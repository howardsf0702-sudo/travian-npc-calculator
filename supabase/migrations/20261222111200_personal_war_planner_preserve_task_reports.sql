-- Preserve stable PWP task identity and Participant reports when a Planner republishes assignments.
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
  v_existing pwp.tasks%rowtype;
  v_is_existing boolean;
  v_assignment_changed boolean;
  v_keep_ids uuid[] := array[]::uuid[];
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

  for v_item in select value from jsonb_array_elements(p_tasks)
  loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'Every task entry must be a JSON object';
    end if;

    v_task_id := nullif(v_item->>'id','')::uuid;
    v_is_existing := v_task_id is not null;
    v_existing := null;
    v_assignment_changed := false;

    if v_is_existing then
      if v_task_id = any(v_keep_ids) then
        raise exception 'A task ID may only appear once in a task list';
      end if;

      select * into v_existing
      from pwp.tasks t
      where t.id=v_task_id and t.operation_id=p_operation_id
      for update;

      if not found then
        raise exception 'Task ID does not belong to this operation';
      end if;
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
        and (
          p.revoked_at is null
          or (v_is_existing and v_existing.participant_id=v_participant_id)
        )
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

    if v_is_existing then
      v_assignment_changed :=
        v_existing.operation_target_id is distinct from v_target_id
        or v_existing.participant_id is distinct from v_participant_id;

      update pwp.tasks t
      set operation_target_id=v_target_id,
          participant_id=v_participant_id,
          task_order=coalesce(nullif(v_item->>'task_order','')::integer, v_count),
          wave_type=v_wave_type,
          source_village_name=coalesce(v_item->>'source_village_name',''),
          source_x=v_source_x,
          source_y=v_source_y,
          arena_level=v_arena,
          artifact_boots=v_boots,
          troop_snapshot=coalesce(v_item->'troop_snapshot','{}'::jsonb),
          dispatch_at=nullif(v_item->>'dispatch_at','')::timestamptz,
          arrival_at=nullif(v_item->>'arrival_at','')::timestamptz,
          plan_payload=coalesce(v_item->'plan_payload','{}'::jsonb),
          notes=coalesce(v_item->>'notes',''),
          participant_payload=case when v_assignment_changed then '{}'::jsonb else t.participant_payload end,
          participant_updated_at=case when v_assignment_changed then null else t.participant_updated_at end,
          updated_at=now()
      where t.id=v_task_id and t.operation_id=p_operation_id;
    else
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
    end if;

    v_keep_ids := array_append(v_keep_ids, v_task_id);

    v_rows := v_rows || jsonb_build_array(jsonb_build_object(
      'id',v_task_id,
      'operation_id',p_operation_id,
      'operation_target_id',v_target_id,
      'participant_id',v_participant_id,
      'task_order',coalesce(nullif(v_item->>'task_order','')::integer,v_count),
      'wave_type',v_wave_type,
      'participant_report_preserved',v_is_existing and not v_assignment_changed
    ));
    v_count := v_count + 1;
  end loop;

  delete from pwp.tasks t
  where t.operation_id=p_operation_id
    and not (t.id = any(v_keep_ids));

  update pwp.operations
  set updated_at=now(),
      status=case when v_count > 0 then 'published' else 'draft' end
  where id=p_operation_id;

  return jsonb_build_object('count',v_count,'tasks',v_rows);
end;
$function$;
