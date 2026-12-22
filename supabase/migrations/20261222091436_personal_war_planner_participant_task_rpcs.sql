-- PWP Participant and Planner task RPC migration.
alter table pwp.tasks
  add column if not exists participant_payload jsonb not null default '{}'::jsonb
    check (jsonb_typeof(participant_payload) = 'object'),
  add column if not exists participant_updated_at timestamptz;

CREATE OR REPLACE FUNCTION pwp_private.require_participant(p_token text)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_participant_id uuid;
  v_token text := lower(btrim(coalesce(p_token, '')));
begin
  if v_token !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid Participant private URL';
  end if;

  select p.id into v_participant_id
  from pwp.operation_participants p
  where p.token_hash = pwp_private.token_hash(v_token)
    and p.revoked_at is null
  limit 1;

  if v_participant_id is null then
    raise exception 'Participant private URL is invalid or revoked';
  end if;
  return v_participant_id;
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.planner_replace_tasks(p_token text, p_operation_id uuid, p_tasks jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_item jsonb;
  v_rows jsonb := '[]'::jsonb;
  v_count integer := 0;
  v_task_id uuid;
  v_target_id uuid;
  v_participant_id uuid;
  v_wave_type text;
  v_boots text;
  v_source_x integer;
  v_source_y integer;
  v_arena integer;
begin
  if not exists (
    select 1 from pwp.operations o where o.id=p_operation_id and o.planner_id=v_planner_id
  ) then
    raise exception 'Operation not found in this Planner workspace';
  end if;
  if p_tasks is null or jsonb_typeof(p_tasks) <> 'array' then
    raise exception 'Tasks must be supplied as a JSON array';
  end if;
  if jsonb_array_length(p_tasks) > 500 then
    raise exception 'A single operation cannot contain more than 500 task rows';
  end if;

  delete from pwp.tasks t where t.operation_id=p_operation_id;

  for v_item in select value from jsonb_array_elements(p_tasks)
  loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'Every task entry must be a JSON object';
    end if;

    v_target_id := (v_item->>'operation_target_id')::uuid;
    v_participant_id := (v_item->>'participant_id')::uuid;
    v_wave_type := coalesce(nullif(v_item->>'wave_type',''), 'real');
    v_boots := coalesce(nullif(v_item->>'artifact_boots',''), 'none');
    v_source_x := nullif(v_item->>'source_x','')::integer;
    v_source_y := nullif(v_item->>'source_y','')::integer;
    v_arena := nullif(v_item->>'arena_level','')::integer;

    if not exists (
      select 1 from pwp.operation_targets t
      where t.id=v_target_id and t.operation_id=p_operation_id
    ) then
      raise exception 'Task target does not belong to this operation';
    end if;
    if not exists (
      select 1 from pwp.operation_participants p
      where p.id=v_participant_id
        and p.operation_id=p_operation_id
        and p.revoked_at is null
    ) then
      raise exception 'Task participant does not belong to this operation or is revoked';
    end if;
    if v_wave_type not in ('real','fake','support','other') then
      raise exception 'Unsupported task wave type';
    end if;
    if v_boots not in ('none','large','small_unique','unspecified') then
      raise exception 'Unsupported artifact boots value';
    end if;
    if v_source_x is not null and v_source_x not between -400 and 400 then
      raise exception 'Source X coordinate is out of range';
    end if;
    if v_source_y is not null and v_source_y not between -400 and 400 then
      raise exception 'Source Y coordinate is out of range';
    end if;
    if v_arena is not null and v_arena not between 0 and 20 then
      raise exception 'Arena level must be between 0 and 20';
    end if;
    if coalesce(v_item->'troop_snapshot','{}'::jsonb) = 'null'::jsonb
      or jsonb_typeof(coalesce(v_item->'troop_snapshot','{}'::jsonb)) <> 'object' then
      raise exception 'Troop snapshot must be a JSON object';
    end if;
    if coalesce(v_item->'plan_payload','{}'::jsonb) = 'null'::jsonb
      or jsonb_typeof(coalesce(v_item->'plan_payload','{}'::jsonb)) <> 'object' then
      raise exception 'Task plan must be a JSON object';
    end if;

    insert into pwp.tasks (
      operation_id, operation_target_id, participant_id, task_order, wave_type,
      source_village_name, source_x, source_y, arena_level, artifact_boots,
      troop_snapshot, dispatch_at, arrival_at, plan_payload, notes
    )
    values (
      p_operation_id,
      v_target_id,
      v_participant_id,
      coalesce(nullif(v_item->>'task_order','')::integer, v_count),
      v_wave_type,
      coalesce(v_item->>'source_village_name',''),
      v_source_x,
      v_source_y,
      v_arena,
      v_boots,
      coalesce(v_item->'troop_snapshot','{}'::jsonb),
      nullif(v_item->>'dispatch_at','')::timestamptz,
      nullif(v_item->>'arrival_at','')::timestamptz,
      coalesce(v_item->'plan_payload','{}'::jsonb),
      coalesce(v_item->>'notes','')
    )
    returning id into v_task_id;

    v_rows := v_rows || jsonb_build_array(jsonb_build_object(
      'id',v_task_id,
      'operation_id',p_operation_id,
      'operation_target_id',v_target_id,
      'participant_id',v_participant_id,
      'task_order',coalesce(nullif(v_item->>'task_order','')::integer,v_count),
      'wave_type',v_wave_type
    ));
    v_count := v_count + 1;
  end loop;

  update pwp.operations set updated_at=now() where id=p_operation_id;
  return jsonb_build_object('count',v_count,'tasks',v_rows);
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.planner_delete_operation(p_token text, p_operation_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_deleted integer;
begin
  delete from pwp.operations o
  where o.id=p_operation_id and o.planner_id=v_planner_id;
  get diagnostics v_deleted = row_count;
  if v_deleted=0 then raise exception 'Operation not found in this Planner workspace'; end if;
  return jsonb_build_object('id',p_operation_id,'deleted',true);
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.participant_get_tasks(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      'id', t.id,
      'task_order', t.task_order,
      'wave_type', t.wave_type,
      'source_village_name', t.source_village_name,
      'source_x', t.source_x,
      'source_y', t.source_y,
      'arena_level', t.arena_level,
      'artifact_boots', t.artifact_boots,
      'troop_snapshot', t.troop_snapshot,
      'dispatch_at', t.dispatch_at,
      'arrival_at', t.arrival_at,
      'plan_payload', t.plan_payload,
      'participant_payload', t.participant_payload,
      'participant_updated_at', t.participant_updated_at,
      'notes', t.notes,
      'target', jsonb_build_object(
        'id', target.id,
        'label', target.label,
        'player_name', target.player_name,
        'village_name', target.village_name,
        'x', target.x,
        'y', target.y,
        'population', target.population
      )
    ) order by t.task_order, t.created_at
  ), '[]'::jsonb)
  into v_tasks
  from pwp.tasks t
  join pwp.operation_targets target
    on target.id=t.operation_target_id and target.operation_id=t.operation_id
  where t.operation_id=v_operation.id
    and t.participant_id=v_participant_id;

  return jsonb_build_object(
    'participant', jsonb_build_object(
      'id',v_participant.id,
      'display_name',v_participant.display_name,
      'profile_payload',v_participant.profile_payload,
      'army_payload',v_participant.army_payload,
      'army_updated_at',v_participant.army_updated_at
    ),
    'operation', jsonb_build_object(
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
$function$


CREATE OR REPLACE FUNCTION pwp_private.participant_submit_report(p_token text, p_profile jsonb, p_army jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_participant_id uuid := pwp_private.require_participant(p_token);
  v_updated_at timestamptz := now();
begin
  if p_profile is null or jsonb_typeof(p_profile) <> 'object' then
    raise exception 'Profile submission must be a JSON object';
  end if;
  if p_army is null or jsonb_typeof(p_army) <> 'object' then
    raise exception 'Army submission must be a JSON object';
  end if;

  update pwp.operation_participants p
  set profile_payload=p_profile,
      army_payload=p_army,
      army_updated_at=v_updated_at,
      updated_at=v_updated_at
  where p.id=v_participant_id and p.revoked_at is null;

  return jsonb_build_object('participant_id',v_participant_id,'updated_at',v_updated_at);
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.participant_submit_task_report(p_token text, p_task_id uuid, p_report jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_participant_id uuid := pwp_private.require_participant(p_token);
  v_updated_at timestamptz := now();
begin
  if p_report is null or jsonb_typeof(p_report) <> 'object' then
    raise exception 'Task report must be a JSON object';
  end if;

  update pwp.tasks t
  set participant_payload=p_report,
      participant_updated_at=v_updated_at,
      updated_at=v_updated_at
  where t.id=p_task_id and t.participant_id=v_participant_id;

  if not found then
    raise exception 'Task not found in this Participant private page';
  end if;

  return jsonb_build_object('task_id',p_task_id,'updated_at',v_updated_at);
end;
$function$


CREATE OR REPLACE FUNCTION public.pwp_planner_replace_tasks(p_token text, p_operation_id uuid, p_tasks jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.planner_replace_tasks(p_token,p_operation_id,p_tasks); $function$


CREATE OR REPLACE FUNCTION public.pwp_planner_delete_operation(p_token text, p_operation_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.planner_delete_operation(p_token,p_operation_id); $function$


CREATE OR REPLACE FUNCTION public.pwp_participant_get_tasks(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.participant_get_tasks(p_token); $function$


CREATE OR REPLACE FUNCTION public.pwp_participant_submit_report(p_token text, p_profile jsonb, p_army jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.participant_submit_report(p_token,p_profile,p_army); $function$


CREATE OR REPLACE FUNCTION public.pwp_participant_submit_task_report(p_token text, p_task_id uuid, p_report jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.participant_submit_task_report(p_token,p_task_id,p_report); $function$



revoke all on function pwp_private.require_participant(text) from public,anon,authenticated;
revoke all on function pwp_private.planner_replace_tasks(text,uuid,jsonb) from public,anon,authenticated;
revoke all on function pwp_private.planner_delete_operation(text,uuid) from public,anon,authenticated;
revoke all on function pwp_private.participant_get_tasks(text) from public,anon,authenticated;
revoke all on function pwp_private.participant_submit_report(text,jsonb,jsonb) from public,anon,authenticated;
revoke all on function pwp_private.participant_submit_task_report(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function pwp_private.planner_replace_tasks(text,uuid,jsonb) to anon,authenticated;
grant execute on function pwp_private.planner_delete_operation(text,uuid) to anon,authenticated;
grant execute on function pwp_private.participant_get_tasks(text) to anon,authenticated;
grant execute on function pwp_private.participant_submit_report(text,jsonb,jsonb) to anon,authenticated;
grant execute on function pwp_private.participant_submit_task_report(text,uuid,jsonb) to anon,authenticated;

revoke all on function public.pwp_planner_replace_tasks(text,uuid,jsonb) from public,anon,authenticated;
revoke all on function public.pwp_planner_delete_operation(text,uuid) from public,anon,authenticated;
revoke all on function public.pwp_participant_get_tasks(text) from public,anon,authenticated;
revoke all on function public.pwp_participant_submit_report(text,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.pwp_participant_submit_task_report(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.pwp_planner_replace_tasks(text,uuid,jsonb) to anon,authenticated;
grant execute on function public.pwp_planner_delete_operation(text,uuid) to anon,authenticated;
grant execute on function public.pwp_participant_get_tasks(text) to anon,authenticated;
grant execute on function public.pwp_participant_submit_report(text,jsonb,jsonb) to anon,authenticated;
grant execute on function public.pwp_participant_submit_task_report(text,uuid,jsonb) to anon,authenticated;

