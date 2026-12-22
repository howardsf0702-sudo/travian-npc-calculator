-- Personal War Planner: lock submitted participant reports.
-- Participants can request permission to edit; the Planner approves or rejects.
-- An approval is consumed by exactly one successful resubmission.

alter table pwp.operation_participants
  add column if not exists report_edit_status text not null default 'none',
  add column if not exists report_edit_requested_at timestamptz,
  add column if not exists report_edit_reviewed_at timestamptz;

do $constraint$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname='operation_participants_report_edit_status_check'
      and conrelid='pwp.operation_participants'::regclass
  ) then
    alter table pwp.operation_participants
      add constraint operation_participants_report_edit_status_check
      check (report_edit_status in ('none','pending','approved','rejected'));
  end if;
end;
$constraint$;

create or replace function pwp_private.planner_get_operation(p_token text, p_operation_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_operation pwp.operations%rowtype;
  v_targets jsonb;
  v_participants jsonb;
  v_tasks jsonb;
  v_key text := pwp_private.encryption_key();
begin
  select * into v_operation
  from pwp.operations o
  where o.id=p_operation_id and o.planner_id=v_planner_id;

  if v_operation.id is null then
    raise exception 'Operation not found in this Planner workspace';
  end if;

  select coalesce(jsonb_agg(to_jsonb(t)-'source_payload' order by t.display_order,t.created_at),'[]'::jsonb)
    into v_targets
  from pwp.operation_targets t
  where t.operation_id=p_operation_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id',p.id,
      'display_name',p.display_name,
      'token',case when p.revoked_at is null
        then extensions.pgp_sym_decrypt(decode(p.token_ciphertext,'base64'),v_key)
        else null end,
      'profile_payload',p.profile_payload,
      'army_payload',p.army_payload,
      'army_updated_at',p.army_updated_at,
      'report_edit_status',p.report_edit_status,
      'report_edit_requested_at',p.report_edit_requested_at,
      'report_edit_reviewed_at',p.report_edit_reviewed_at,
      'revoked_at',p.revoked_at,
      'created_at',p.created_at
    ) order by p.created_at
  ),'[]'::jsonb)
  into v_participants
  from pwp.operation_participants p
  where p.operation_id=p_operation_id;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.task_order,t.created_at),'[]'::jsonb)
    into v_tasks
  from pwp.tasks t
  where t.operation_id=p_operation_id;

  return jsonb_build_object(
    'operation',to_jsonb(v_operation),
    'targets',v_targets,
    'participants',v_participants,
    'tasks',v_tasks
  );
end;
$function$;

create or replace function pwp_private.participant_get_tasks(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_participant_id uuid := pwp_private.require_participant(p_token);
  v_participant pwp.operation_participants%rowtype;
  v_operation pwp.operations%rowtype;
  v_tasks jsonb;
begin
  select * into v_participant
  from pwp.operation_participants p
  where p.id=v_participant_id;

  select * into v_operation
  from pwp.operations o
  where o.id=v_participant.operation_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id',t.id,
      'task_order',t.task_order,
      'wave_type',t.wave_type,
      'source_village_name',t.source_village_name,
      'source_x',t.source_x,
      'source_y',t.source_y,
      'arena_level',t.arena_level,
      'artifact_boots',t.artifact_boots,
      'troop_snapshot',t.troop_snapshot,
      'dispatch_at',t.dispatch_at,
      'arrival_at',t.arrival_at,
      'plan_payload',t.plan_payload,
      'participant_payload',t.participant_payload,
      'participant_updated_at',t.participant_updated_at,
      'notes',t.notes,
      'target',jsonb_build_object(
        'id',target.id,
        'label',target.label,
        'player_name',target.player_name,
        'village_name',target.village_name,
        'x',target.x,
        'y',target.y,
        'population',target.population
      )
    ) order by t.task_order,t.created_at
  ),'[]'::jsonb)
  into v_tasks
  from pwp.tasks t
  join pwp.operation_targets target
    on target.id=t.operation_target_id and target.operation_id=t.operation_id
  where t.operation_id=v_operation.id
    and t.participant_id=v_participant_id;

  return jsonb_build_object(
    'participant',jsonb_build_object(
      'id',v_participant.id,
      'display_name',v_participant.display_name,
      'profile_payload',v_participant.profile_payload,
      'army_payload',v_participant.army_payload,
      'army_updated_at',v_participant.army_updated_at,
      'report_edit_status',v_participant.report_edit_status,
      'report_edit_requested_at',v_participant.report_edit_requested_at,
      'report_edit_reviewed_at',v_participant.report_edit_reviewed_at
    ),
    'operation',jsonb_build_object(
      'id',v_operation.id,
      'operation_name',v_operation.operation_name,
      'server_label',v_operation.server_label,
      'world_speed',v_operation.world_speed,
      'map_size',v_operation.map_size,
      'server_timezone',v_operation.server_timezone,
      'status',v_operation.status,
      'target_arrival_at',v_operation.target_arrival_at
    ),
    'tasks',v_tasks
  );
end;
$function$;

create or replace function pwp_private.participant_request_report_edit(p_token text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_participant_id uuid := pwp_private.require_participant(p_token);
  v_participant pwp.operation_participants%rowtype;
  v_requested_at timestamptz := now();
begin
  select * into v_participant
  from pwp.operation_participants p
  where p.id=v_participant_id
    and p.revoked_at is null
  for update;

  if not found then
    raise exception 'Participant private URL is invalid or revoked';
  end if;
  if v_participant.army_updated_at is null then
    raise exception 'REPORT_NOT_SUBMITTED' using errcode='22023';
  end if;
  if v_participant.report_edit_status='pending' then
    raise exception 'REPORT_EDIT_ALREADY_PENDING' using errcode='22023';
  end if;
  if v_participant.report_edit_status='approved' then
    raise exception 'REPORT_EDIT_ALREADY_APPROVED' using errcode='22023';
  end if;

  update pwp.operation_participants
  set report_edit_status='pending',
      report_edit_requested_at=v_requested_at,
      report_edit_reviewed_at=null,
      updated_at=v_requested_at
  where id=v_participant_id;

  update pwp.operations
  set updated_at=v_requested_at
  where id=v_participant.operation_id;

  return jsonb_build_object('requested',true,'status','pending','requested_at',v_requested_at);
end;
$function$;

create or replace function pwp_private.planner_review_report_edit(
  p_token text,
  p_participant_id uuid,
  p_approve boolean
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_participant pwp.operation_participants%rowtype;
  v_status text;
  v_reviewed_at timestamptz := now();
begin
  if p_approve is null then
    raise exception 'INVALID_REPORT_EDIT_DECISION' using errcode='22023';
  end if;

  select p.* into v_participant
  from pwp.operation_participants p
  join pwp.operations o on o.id=p.operation_id
  where p.id=p_participant_id
    and o.planner_id=v_planner_id
    and o.status<>'closed'
    and p.revoked_at is null
  for update of p;

  if not found then
    raise exception 'PARTICIPANT_NOT_FOUND_OR_FORBIDDEN';
  end if;
  if v_participant.army_updated_at is null or v_participant.report_edit_status<>'pending' then
    raise exception 'REPORT_EDIT_REQUEST_NOT_PENDING' using errcode='22023';
  end if;

  v_status:=case when p_approve then 'approved' else 'rejected' end;

  update pwp.operation_participants
  set report_edit_status=v_status,
      report_edit_reviewed_at=v_reviewed_at,
      updated_at=v_reviewed_at
  where id=p_participant_id;

  update pwp.operations
  set updated_at=v_reviewed_at
  where id=v_participant.operation_id;

  return jsonb_build_object(
    'participant_id',p_participant_id,
    'status',v_status,
    'reviewed_at',v_reviewed_at
  );
end;
$function$;

create or replace function pwp_private.participant_submit_report(p_token text,p_profile jsonb,p_army jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_participant_id uuid := pwp_private.require_participant(p_token);
  v_participant pwp.operation_participants%rowtype;
  v_updated_at timestamptz := now();
begin
  if p_profile is null or jsonb_typeof(p_profile)<>'object' then
    raise exception 'Profile submission must be a JSON object';
  end if;
  if p_army is null or jsonb_typeof(p_army)<>'object' then
    raise exception 'Army submission must be a JSON object';
  end if;

  select * into v_participant
  from pwp.operation_participants p
  where p.id=v_participant_id
    and p.revoked_at is null
  for update;

  if not found then
    raise exception 'Participant private URL is invalid or revoked';
  end if;

  if v_participant.army_updated_at is not null
     and v_participant.report_edit_status<>'approved' then
    raise exception 'REPORT_EDIT_APPROVAL_REQUIRED' using errcode='42501';
  end if;

  update pwp.operation_participants
  set profile_payload=p_profile,
      army_payload=p_army,
      army_updated_at=v_updated_at,
      report_edit_status='none',
      report_edit_requested_at=null,
      report_edit_reviewed_at=null,
      updated_at=v_updated_at
  where id=v_participant_id;

  return jsonb_build_object(
    'participant_id',v_participant_id,
    'updated_at',v_updated_at,
    'report_edit_status','none'
  );
end;
$function$;

create or replace function public.pwp_participant_request_report_edit(p_token text)
returns jsonb
language sql
set search_path to ''
as $function$
  select pwp_private.participant_request_report_edit(p_token);
$function$;

create or replace function public.pwp_planner_review_report_edit(
  p_token text,
  p_participant_id uuid,
  p_approve boolean
)
returns jsonb
language sql
set search_path to ''
as $function$
  select pwp_private.planner_review_report_edit(p_token,p_participant_id,p_approve);
$function$;

revoke all on function pwp_private.participant_request_report_edit(text) from public,anon,authenticated;
revoke all on function pwp_private.planner_review_report_edit(text,uuid,boolean) from public,anon,authenticated;
grant execute on function pwp_private.participant_request_report_edit(text) to anon,authenticated;
grant execute on function pwp_private.planner_review_report_edit(text,uuid,boolean) to anon,authenticated;

revoke all on function public.pwp_participant_request_report_edit(text) from public,anon,authenticated;
revoke all on function public.pwp_planner_review_report_edit(text,uuid,boolean) from public,anon,authenticated;
grant execute on function public.pwp_participant_request_report_edit(text) to anon,authenticated;
grant execute on function public.pwp_planner_review_report_edit(text,uuid,boolean) to anon,authenticated;
