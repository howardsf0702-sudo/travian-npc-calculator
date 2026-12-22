-- Keep the Planner commander's own source villages and assignments private.
-- These records live in operations.settings_payload and are only returned by
-- pwp_planner_get_operation (Planner-token protected). Participant RPCs use an
-- explicit allow-list and never return settings_payload.

create or replace function pwp_private.planner_save_commander_plan(
  p_token text,
  p_operation_id uuid,
  p_target_arrival_at timestamptz,
  p_commander_plan jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_operation pwp.operations%rowtype;
  v_source jsonb;
  v_task jsonb;
  v_target_id uuid;
  v_selected_ids uuid[];
  v_source_count integer;
  v_task_count integer;
  v_selected_count integer;
  v_saved_at timestamptz := now();
begin
  select * into v_operation
  from pwp.operations o
  where o.id=p_operation_id
    and o.planner_id=v_planner_id
    and o.status<>'closed'
  for update;

  if not found then
    raise exception 'Operation not found in this Planner workspace or is closed';
  end if;

  if p_commander_plan is null or jsonb_typeof(p_commander_plan)<>'object' then
    raise exception 'Commander plan must be a JSON object';
  end if;
  if jsonb_typeof(p_commander_plan->'sources')<>'array'
     or jsonb_typeof(p_commander_plan->'selected_target_ids')<>'array'
     or jsonb_typeof(p_commander_plan->'tasks')<>'array' then
    raise exception 'Commander plan must contain source, selected-target, and task arrays';
  end if;

  v_source_count:=jsonb_array_length(p_commander_plan->'sources');
  v_selected_count:=jsonb_array_length(p_commander_plan->'selected_target_ids');
  v_task_count:=jsonb_array_length(p_commander_plan->'tasks');

  if v_source_count<1 or v_selected_count<1 or v_task_count<1 then
    raise exception 'Add at least one source village and select at least one target';
  end if;
  if v_source_count>30 or v_selected_count>100 or v_task_count>3000 then
    raise exception 'Commander plan exceeds the supported size';
  end if;

  if exists (
    select 1
    from jsonb_array_elements_text(p_commander_plan->'selected_target_ids') as selected(value)
    where selected.value !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  ) then
    raise exception 'Selected target IDs must be valid UUIDs';
  end if;

  select array_agg(selected.value::uuid)
  into v_selected_ids
  from jsonb_array_elements_text(p_commander_plan->'selected_target_ids') as selected(value);

  if cardinality(v_selected_ids)<>v_selected_count then
    raise exception 'Invalid selected target IDs';
  end if;
  if exists (
    select 1 from unnest(v_selected_ids) as selected(id)
    group by selected.id having count(*)>1
  ) then
    raise exception 'A target can only be selected once';
  end if;
  if exists (
    select 1 from unnest(v_selected_ids) as selected(id)
    where not exists (
      select 1 from pwp.operation_targets target
      where target.id=selected.id and target.operation_id=p_operation_id
    )
  ) then
    raise exception 'A selected target does not belong to this operation';
  end if;

  for v_source in
    select value from jsonb_array_elements(p_commander_plan->'sources')
  loop
    if jsonb_typeof(v_source)<>'object'
       or coalesce(v_source->>'coord','')=''
       or coalesce(v_source->>'tribe','') not in ('germanic','gaul','roman')
       or jsonb_typeof(v_source->'attackTroops')<>'object' then
      raise exception 'Each Commander source village must include coordinates, tribe, and troop counts';
    end if;
    if coalesce(v_source->>'x','') !~ '^-?[0-9]+$'
       or coalesce(v_source->>'y','') !~ '^-?[0-9]+$'
       or abs((v_source->>'x')::integer)>400
       or abs((v_source->>'y')::integer)>400 then
      raise exception 'Commander source village coordinates must be whole numbers within -400 to 400';
    end if;
    if coalesce(v_source->>'arenaLevel','') !~ '^[0-9]+$'
       or (v_source->>'arenaLevel')::integer not between 0 and 20
       or coalesce(v_source->>'artifactBoots','') not in ('none','large','small_unique') then
      raise exception 'Commander source village Tournament Square or Hero Boots data is invalid';
    end if;
    if (select coalesce(sum(case when jsonb_typeof(entry.value)='number' then (entry.value #>> '{}')::numeric else 0 end),0)
        from jsonb_each(v_source->'attackTroops') as entry)>0
       or coalesce((v_source->>'rams')::integer,0)>0
       or coalesce((v_source->>'catapults')::integer,0)>0 then
      null;
    else
      raise exception 'Each Commander source village must include at least one troop or siege engine';
    end if;
  end loop;

  if v_task_count<>v_source_count*v_selected_count then
    raise exception 'Commander task count does not match the selected targets and source villages';
  end if;

  for v_task in
    select value from jsonb_array_elements(p_commander_plan->'tasks')
  loop
    if coalesce(v_task->>'target_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Commander task has an invalid target ID';
    end if;
    v_target_id:=(v_task->>'target_id')::uuid;
    if not v_target_id=any(v_selected_ids) then
      raise exception 'Commander task references a target that was not selected';
    end if;
    if not exists (
      select 1 from pwp.operation_targets target
      where target.id=v_target_id and target.operation_id=p_operation_id
        and (case when target.is_true then 'real' else 'fake' end)=v_task->>'wave_type'
    ) then
      raise exception 'Commander task target or REAL / FAKE type is no longer current';
    end if;
    if coalesce(v_task->>'source_x','') !~ '^-?[0-9]+$'
       or coalesce(v_task->>'source_y','') !~ '^-?[0-9]+$'
       or abs((v_task->>'source_x')::integer)>400
       or abs((v_task->>'source_y')::integer)>400
       or coalesce(v_task->>'dispatch_at','')='' or coalesce(v_task->>'arrival_at','')='' then
      raise exception 'Commander task is missing valid source coordinates or schedule times';
    end if;
  end loop;

  if p_target_arrival_at is null then
    raise exception 'A shared target arrival timestamp is required';
  end if;

  update pwp.operations
  set target_arrival_at=p_target_arrival_at,
      settings_payload=jsonb_set(
        coalesce(settings_payload,'{}'::jsonb),
        '{commander_plan}',
        p_commander_plan||jsonb_build_object('generated_at',v_saved_at),
        true
      ),
      updated_at=v_saved_at
  where id=p_operation_id
    and planner_id=v_planner_id;

  return jsonb_build_object(
    'saved',true,
    'source_count',v_source_count,
    'selected_target_count',v_selected_count,
    'assignment_count',v_task_count,
    'saved_at',v_saved_at
  );
end;
$function$;

create or replace function public.pwp_planner_save_commander_plan(
  p_token text,
  p_operation_id uuid,
  p_target_arrival_at timestamptz,
  p_commander_plan jsonb
)
returns jsonb
language sql
set search_path to ''
as $function$
  select pwp_private.planner_save_commander_plan(p_token,p_operation_id,p_target_arrival_at,p_commander_plan);
$function$;

revoke all on function pwp_private.planner_save_commander_plan(text,uuid,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function pwp_private.planner_save_commander_plan(text,uuid,timestamptz,jsonb) to anon,authenticated;
revoke all on function public.pwp_planner_save_commander_plan(text,uuid,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.pwp_planner_save_commander_plan(text,uuid,timestamptz,jsonb) to anon,authenticated;
