
-- PWP V1.1: shared operation targets, single-target deletion, announcements,
-- simplified operation settings, and Participant plan data for the shared-target workflow.

alter table pwp.operation_targets
  add column if not exists is_true boolean not null default true;

alter table pwp.operations
  alter column server_timezone set default 'UTC';

create table if not exists pwp.announcements (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references pwp.operations(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  priority text not null default 'normal'
    check (priority in ('normal','important','urgent')),
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists pwp_announcements_operation_order_idx
  on pwp.announcements(operation_id, is_pinned desc, created_at desc);

alter table pwp.announcements enable row level security;
alter table pwp.announcements force row level security;
revoke all on pwp.announcements from public, anon, authenticated;
revoke all on schema pwp from public, anon, authenticated;

create or replace function pwp_private.planner_set_operation_arrival(
  p_token text, p_operation_id uuid, p_target_arrival_at timestamptz
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_row pwp.operations%rowtype;
begin
  update pwp.operations o
  set target_arrival_at=p_target_arrival_at,
      updated_at=now()
  where o.id=p_operation_id and o.planner_id=v_planner_id
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Operation not found in this Planner workspace';
  end if;

  return jsonb_build_object('id',v_row.id,'target_arrival_at',v_row.target_arrival_at);
end;
$function$;

create or replace function pwp_private.planner_set_target_attack_type(
  p_token text, p_operation_id uuid, p_target_id uuid, p_is_true boolean
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_row pwp.operation_targets%rowtype;
begin
  update pwp.operation_targets t
  set is_true=coalesce(p_is_true,true), updated_at=now()
  from pwp.operations o
  where t.id=p_target_id and t.operation_id=p_operation_id
    and o.id=t.operation_id and o.planner_id=v_planner_id
  returning t.* into v_row;

  if v_row.id is null then
    raise exception 'Target not found in this Planner operation';
  end if;

  update pwp.tasks task
  set wave_type=case when v_row.is_true then 'real' else 'fake' end,
      updated_at=now()
  where task.operation_target_id=v_row.id
    and task.operation_id=p_operation_id;

  return jsonb_build_object('id',v_row.id,'is_true',v_row.is_true);
end;
$function$;

create or replace function pwp_private.planner_delete_operation_target(
  p_token text, p_operation_id uuid, p_target_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_deleted_tasks integer := 0;
  v_deleted_targets integer := 0;
begin
  if not exists (
    select 1 from pwp.operations o
    where o.id=p_operation_id and o.planner_id=v_planner_id
  ) then
    raise exception 'Operation not found in this Planner workspace';
  end if;

  delete from pwp.tasks t
  where t.operation_id=p_operation_id and t.operation_target_id=p_target_id;
  get diagnostics v_deleted_tasks = row_count;

  delete from pwp.operation_targets t
  where t.id=p_target_id and t.operation_id=p_operation_id;
  get diagnostics v_deleted_targets = row_count;

  if v_deleted_targets=0 then
    raise exception 'Target not found in this operation';
  end if;

  update pwp.operations set updated_at=now() where id=p_operation_id;

  return jsonb_build_object(
    'target_id',p_target_id,
    'deleted_tasks',v_deleted_tasks,
    'deleted',true
  );
end;
$function$;

create or replace function pwp_private.planner_upsert_announcement(
  p_token text,
  p_operation_id uuid,
  p_announcement_id uuid,
  p_title text,
  p_body text,
  p_priority text default 'normal',
  p_is_pinned boolean default false
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_row pwp.announcements%rowtype;
  v_title text := btrim(coalesce(p_title,''));
  v_body text := btrim(coalesce(p_body,''));
  v_priority text := coalesce(nullif(p_priority,''),'normal');
begin
  if not exists (
    select 1 from pwp.operations o
    where o.id=p_operation_id and o.planner_id=v_planner_id
  ) then
    raise exception 'Operation not found in this Planner workspace';
  end if;
  if char_length(v_title) not between 1 and 120 then
    raise exception 'Announcement title must contain 1 to 120 characters';
  end if;
  if char_length(v_body) not between 1 and 4000 then
    raise exception 'Announcement body must contain 1 to 4000 characters';
  end if;
  if v_priority not in ('normal','important','urgent') then
    raise exception 'Unsupported announcement priority';
  end if;

  if p_announcement_id is null then
    insert into pwp.announcements(operation_id,title,body,priority,is_pinned)
    values(p_operation_id,v_title,v_body,v_priority,coalesce(p_is_pinned,false))
    returning * into v_row;
  else
    update pwp.announcements a
    set title=v_title, body=v_body, priority=v_priority,
        is_pinned=coalesce(p_is_pinned,false), updated_at=now()
    where a.id=p_announcement_id and a.operation_id=p_operation_id
    returning * into v_row;

    if v_row.id is null then
      raise exception 'Announcement not found in this operation';
    end if;
  end if;

  update pwp.operations set updated_at=now() where id=p_operation_id;

  return to_jsonb(v_row);
end;
$function$;

create or replace function pwp_private.planner_delete_announcement(
  p_token text, p_operation_id uuid, p_announcement_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_deleted integer;
begin
  delete from pwp.announcements a
  using pwp.operations o
  where a.id=p_announcement_id and a.operation_id=p_operation_id
    and o.id=a.operation_id and o.planner_id=v_planner_id;
  get diagnostics v_deleted=row_count;
  if v_deleted=0 then
    raise exception 'Announcement not found in this Planner operation';
  end if;
  return jsonb_build_object('id',p_announcement_id,'deleted',true);
end;
$function$;

create or replace function pwp_private.planner_get_operation(p_token text, p_operation_id uuid)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path = ''
as $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_operation pwp.operations%rowtype;
  v_targets jsonb;
  v_participants jsonb;
  v_tasks jsonb;
  v_saved_targets jsonb;
  v_announcements jsonb;
  v_key text := pwp_private.encryption_key();
begin
  select * into v_operation
  from pwp.operations o
  where o.id=p_operation_id and o.planner_id=v_planner_id;

  if v_operation.id is null then
    raise exception 'Operation not found in this Planner workspace';
  end if;

  select coalesce(jsonb_agg(to_jsonb(t)-'source_payload' order by t.display_order,t.created_at),'[]'::jsonb)
  into v_targets from pwp.operation_targets t where t.operation_id=p_operation_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,
    'display_name',p.display_name,
    'token',case when p.revoked_at is null
      then extensions.pgp_sym_decrypt(decode(p.token_ciphertext,'base64'),v_key) else null end,
    'profile_payload',p.profile_payload,
    'army_payload',p.army_payload,
    'army_updated_at',p.army_updated_at,
    'revoked_at',p.revoked_at,
    'created_at',p.created_at
  ) order by p.created_at),'[]'::jsonb)
  into v_participants from pwp.operation_participants p where p.operation_id=p_operation_id;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.task_order,t.created_at),'[]'::jsonb)
  into v_tasks from pwp.tasks t where t.operation_id=p_operation_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',s.id,'label',s.label,'player_name',s.player_name,
    'village_name',s.village_name,'x',s.x,'y',s.y,'population',s.population
  ) order by s.updated_at desc),'[]'::jsonb)
  into v_saved_targets from pwp.saved_targets s where s.planner_id=v_planner_id;

  select coalesce(jsonb_agg(to_jsonb(a) order by a.is_pinned desc,a.created_at desc),'[]'::jsonb)
  into v_announcements from pwp.announcements a where a.operation_id=p_operation_id;

  return jsonb_build_object(
    'operation',to_jsonb(v_operation),
    'targets',v_targets,
    'saved_targets',v_saved_targets,
    'participants',v_participants,
    'tasks',v_tasks,
    'announcements',v_announcements
  );
end;
$function$;

create or replace function pwp_private.participant_get_tasks(p_token text)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path = ''
as $function$
declare
  v_participant_id uuid := pwp_private.require_participant(p_token);
  v_participant pwp.operation_participants%rowtype;
  v_operation pwp.operations%rowtype;
  v_tasks jsonb;
  v_announcements jsonb;
begin
  select * into v_participant
  from pwp.operation_participants p where p.id=v_participant_id;

  select * into v_operation
  from pwp.operations o where o.id=v_participant.operation_id;

  select coalesce(jsonb_agg(jsonb_build_object(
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
    'target',jsonb_build_object(
      'id',target.id,
      'label',target.label,
      'player_name',target.player_name,
      'village_name',target.village_name,
      'x',target.x,
      'y',target.y,
      'population',target.population,
      'is_true',target.is_true
    )
  ) order by t.task_order,t.created_at),'[]'::jsonb)
  into v_tasks
  from pwp.tasks t
  join pwp.operation_targets target
    on target.id=t.operation_target_id and target.operation_id=t.operation_id
  where t.operation_id=v_operation.id and t.participant_id=v_participant_id;

  select coalesce(jsonb_agg(to_jsonb(a) order by a.is_pinned desc,a.created_at desc),'[]'::jsonb)
  into v_announcements
  from pwp.announcements a where a.operation_id=v_operation.id;

  return jsonb_build_object(
    'participant',jsonb_build_object(
      'id',v_participant.id,
      'display_name',v_participant.display_name,
      'profile_payload',v_participant.profile_payload,
      'army_payload',v_participant.army_payload,
      'army_updated_at',v_participant.army_updated_at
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
    'tasks',v_tasks,
    'announcements',v_announcements
  );
end;
$function$;

create or replace function public.pwp_planner_set_operation_arrival(p_token text,p_operation_id uuid,p_target_arrival_at timestamptz)
returns jsonb language sql set search_path=''
as $function$ select pwp_private.planner_set_operation_arrival(p_token,p_operation_id,p_target_arrival_at); $function$;

create or replace function public.pwp_planner_set_target_attack_type(p_token text,p_operation_id uuid,p_target_id uuid,p_is_true boolean)
returns jsonb language sql set search_path=''
as $function$ select pwp_private.planner_set_target_attack_type(p_token,p_operation_id,p_target_id,p_is_true); $function$;

create or replace function public.pwp_planner_delete_operation_target(p_token text,p_operation_id uuid,p_target_id uuid)
returns jsonb language sql set search_path=''
as $function$ select pwp_private.planner_delete_operation_target(p_token,p_operation_id,p_target_id); $function$;

create or replace function public.pwp_planner_upsert_announcement(p_token text,p_operation_id uuid,p_announcement_id uuid,p_title text,p_body text,p_priority text,p_is_pinned boolean)
returns jsonb language sql set search_path=''
as $function$ select pwp_private.planner_upsert_announcement(p_token,p_operation_id,p_announcement_id,p_title,p_body,p_priority,p_is_pinned); $function$;

create or replace function public.pwp_planner_delete_announcement(p_token text,p_operation_id uuid,p_announcement_id uuid)
returns jsonb language sql set search_path=''
as $function$ select pwp_private.planner_delete_announcement(p_token,p_operation_id,p_announcement_id); $function$;

-- Preserve the existing narrow RPC boundary for the replacement functions and wrappers.
revoke all on function pwp_private.planner_set_operation_arrival(text,uuid,timestamptz) from public,anon,authenticated;
revoke all on function pwp_private.planner_set_target_attack_type(text,uuid,uuid,boolean) from public,anon,authenticated;
revoke all on function pwp_private.planner_delete_operation_target(text,uuid,uuid) from public,anon,authenticated;
revoke all on function pwp_private.planner_upsert_announcement(text,uuid,uuid,text,text,text,boolean) from public,anon,authenticated;
revoke all on function pwp_private.planner_delete_announcement(text,uuid,uuid) from public,anon,authenticated;
revoke all on function public.pwp_planner_set_operation_arrival(text,uuid,timestamptz) from public,anon,authenticated;
revoke all on function public.pwp_planner_set_target_attack_type(text,uuid,uuid,boolean) from public,anon,authenticated;
revoke all on function public.pwp_planner_delete_operation_target(text,uuid,uuid) from public,anon,authenticated;
revoke all on function public.pwp_planner_upsert_announcement(text,uuid,uuid,text,text,text,boolean) from public,anon,authenticated;
revoke all on function public.pwp_planner_delete_announcement(text,uuid,uuid) from public,anon,authenticated;

grant execute on function pwp_private.planner_set_operation_arrival(text,uuid,timestamptz) to anon,authenticated;
grant execute on function pwp_private.planner_set_target_attack_type(text,uuid,uuid,boolean) to anon,authenticated;
grant execute on function pwp_private.planner_delete_operation_target(text,uuid,uuid) to anon,authenticated;
grant execute on function pwp_private.planner_upsert_announcement(text,uuid,uuid,text,text,text,boolean) to anon,authenticated;
grant execute on function pwp_private.planner_delete_announcement(text,uuid,uuid) to anon,authenticated;
grant execute on function public.pwp_planner_set_operation_arrival(text,uuid,timestamptz) to anon,authenticated;
grant execute on function public.pwp_planner_set_target_attack_type(text,uuid,uuid,boolean) to anon,authenticated;
grant execute on function public.pwp_planner_delete_operation_target(text,uuid,uuid) to anon,authenticated;
grant execute on function public.pwp_planner_upsert_announcement(text,uuid,uuid,text,text,text,boolean) to anon,authenticated;
grant execute on function public.pwp_planner_delete_announcement(text,uuid,uuid) to anon,authenticated;
