-- PWP: validate map-size target bounds, include Saved Targets in operation detail,
-- and set operation status when assignments are published.
CREATE OR REPLACE FUNCTION pwp_private.planner_add_operation_target(p_token text, p_operation_id uuid, p_target jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_saved_target_id uuid;
  v_row pwp.operation_targets%rowtype;
  v_source_type text;
  v_map_size integer;
  v_x integer;
  v_y integer;
begin
  if p_target is null or jsonb_typeof(p_target) <> 'object' then
    raise exception 'Target payload must be a JSON object';
  end if;

  if not exists (
    select 1 from pwp.operations o
    where o.id = p_operation_id and o.planner_id = v_planner_id
  ) then
    raise exception 'Operation not found in this Planner workspace';
  end if;

  select o.map_size into v_map_size
  from pwp.operations o
  where o.id = p_operation_id and o.planner_id = v_planner_id;

  v_saved_target_id := nullif(p_target->>'saved_target_id', '')::uuid;
  v_source_type := coalesce(nullif(p_target->>'source_type', ''), 'manual');
  v_x := (p_target->>'x')::integer;
  v_y := (p_target->>'y')::integer;

  if v_source_type not in ('travian_paste', 'manual', 'saved_target') then
    raise exception 'Unsupported target source type';
  end if;
  if v_map_size = 401 and (v_x not between -200 and 200 or v_y not between -200 and 200) then
    raise exception 'Target coordinates exceed the 401 map boundary';
  end if;
  if v_map_size = 801 and (v_x not between -400 and 400 or v_y not between -400 and 400) then
    raise exception 'Target coordinates exceed the 801 map boundary';
  end if;

  if v_source_type = 'saved_target' and v_saved_target_id is null then
    raise exception 'Saved Target source requires a saved_target_id';
  end if;
  if v_saved_target_id is not null and not exists (
    select 1 from pwp.saved_targets s
    where s.id = v_saved_target_id and s.planner_id = v_planner_id
  ) then
    raise exception 'Saved Target does not belong to this Planner';
  end if;

  insert into pwp.operation_targets (
    operation_id, saved_target_id, display_order, label, player_name,
    village_name, x, y, population, source_type, source_payload
  )
  values (
    p_operation_id,
    v_saved_target_id,
    coalesce(nullif(p_target->>'display_order', '')::integer, 0),
    coalesce(p_target->>'label', ''),
    coalesce(p_target->>'player_name', ''),
    coalesce(p_target->>'village_name', ''),
    v_x,
    v_y,
    nullif(p_target->>'population', '')::integer,
    v_source_type,
    coalesce(p_target->'source_payload', '{}'::jsonb)
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'operation_id', v_row.operation_id,
    'saved_target_id', v_row.saved_target_id,
    'display_order', v_row.display_order,
    'label', v_row.label,
    'player_name', v_row.player_name,
    'village_name', v_row.village_name,
    'x', v_row.x,
    'y', v_row.y,
    'population', v_row.population,
    'source_type', v_row.source_type
  );
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.planner_get_operation(p_token text, p_operation_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_operation pwp.operations%rowtype;
  v_targets jsonb;
  v_participants jsonb;
  v_tasks jsonb;
  v_saved_targets jsonb;
  v_key text := pwp_private.encryption_key();
begin
  select * into v_operation
  from pwp.operations o
  where o.id = p_operation_id and o.planner_id = v_planner_id;

  if v_operation.id is null then
    raise exception 'Operation not found in this Planner workspace';
  end if;

  select coalesce(jsonb_agg(to_jsonb(t) - 'source_payload' order by t.display_order, t.created_at), '[]'::jsonb)
    into v_targets
  from pwp.operation_targets t
  where t.operation_id = p_operation_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'display_name', p.display_name,
      'token', case when p.revoked_at is null
        then extensions.pgp_sym_decrypt(decode(p.token_ciphertext, 'base64'), v_key)
        else null end,
      'profile_payload', p.profile_payload,
      'army_payload', p.army_payload,
      'army_updated_at', p.army_updated_at,
      'revoked_at', p.revoked_at,
      'created_at', p.created_at
    ) order by p.created_at
  ), '[]'::jsonb)
    into v_participants
  from pwp.operation_participants p
  where p.operation_id = p_operation_id;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.task_order, t.created_at), '[]'::jsonb)
    into v_tasks
  from pwp.tasks t
  where t.operation_id = p_operation_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',s.id,'label',s.label,'player_name',s.player_name,
    'village_name',s.village_name,'x',s.x,'y',s.y,'population',s.population
  ) order by s.updated_at desc), '[]'::jsonb)
    into v_saved_targets
  from pwp.saved_targets s
  where s.planner_id = v_planner_id;

  return jsonb_build_object(
    'operation', to_jsonb(v_operation),
    'targets', v_targets,
    'saved_targets', v_saved_targets,
    'participants', v_participants,
    'tasks', v_tasks
  );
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

  update pwp.operations
  set updated_at=now(),
      status=case when v_count > 0 then 'published' else 'draft' end
  where id=p_operation_id;

  return jsonb_build_object('count',v_count,'tasks',v_rows);
end;
$function$

