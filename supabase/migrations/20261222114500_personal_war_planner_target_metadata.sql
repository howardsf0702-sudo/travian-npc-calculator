
-- PWP V1.1: persist multilingual Travian target metadata (Alliance and Tribe).

alter table pwp.operation_targets
  add column if not exists alliance_name text not null default '',
  add column if not exists tribe text not null default '';

alter table pwp.saved_targets
  add column if not exists alliance_name text not null default '',
  add column if not exists tribe text not null default '';

create or replace function pwp_private.planner_create_saved_target(p_token text,p_target jsonb)
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_row pwp.saved_targets%rowtype;
begin
  if p_target is null or jsonb_typeof(p_target)<>'object' then
    raise exception 'Target payload must be a JSON object';
  end if;

  insert into pwp.saved_targets(
    planner_id,label,player_name,village_name,alliance_name,tribe,
    x,y,population,source_payload
  )
  values(
    v_planner_id,
    btrim(coalesce(p_target->>'label',p_target->>'village_name','')),
    coalesce(p_target->>'player_name',''),
    coalesce(p_target->>'village_name',''),
    coalesce(p_target->>'alliance_name',''),
    coalesce(p_target->>'tribe',''),
    (p_target->>'x')::integer,
    (p_target->>'y')::integer,
    nullif(p_target->>'population','')::integer,
    coalesce(p_target->'source_payload','{}'::jsonb)
  )
  returning * into v_row;

  return jsonb_build_object(
    'id',v_row.id,'label',v_row.label,'player_name',v_row.player_name,
    'village_name',v_row.village_name,'alliance_name',v_row.alliance_name,
    'tribe',v_row.tribe,'x',v_row.x,'y',v_row.y,'population',v_row.population
  );
end;
$function$;

create or replace function pwp_private.planner_add_operation_target(p_token text,p_operation_id uuid,p_target jsonb)
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_saved_target_id uuid;
  v_row pwp.operation_targets%rowtype;
  v_source_type text;
  v_map_size integer;
  v_x integer;
  v_y integer;
begin
  if p_target is null or jsonb_typeof(p_target)<>'object' then
    raise exception 'Target payload must be a JSON object';
  end if;

  if not exists(select 1 from pwp.operations o where o.id=p_operation_id and o.planner_id=v_planner_id) then
    raise exception 'Operation not found in this Planner workspace';
  end if;

  select o.map_size into v_map_size
  from pwp.operations o
  where o.id=p_operation_id and o.planner_id=v_planner_id;

  v_saved_target_id:=nullif(p_target->>'saved_target_id','')::uuid;
  v_source_type:=coalesce(nullif(p_target->>'source_type',''),'manual');
  v_x:=(p_target->>'x')::integer;
  v_y:=(p_target->>'y')::integer;

  if v_source_type not in ('travian_paste','manual','saved_target') then
    raise exception 'Unsupported target source type';
  end if;
  if v_map_size=401 and (v_x not between -200 and 200 or v_y not between -200 and 200) then
    raise exception 'Target coordinates exceed the 401 map boundary';
  end if;
  if v_map_size=801 and (v_x not between -400 and 400 or v_y not between -400 and 400) then
    raise exception 'Target coordinates exceed the 801 map boundary';
  end if;
  if v_source_type='saved_target' and v_saved_target_id is null then
    raise exception 'Saved Target source requires a saved_target_id';
  end if;
  if v_saved_target_id is not null and not exists(
    select 1 from pwp.saved_targets s where s.id=v_saved_target_id and s.planner_id=v_planner_id
  ) then
    raise exception 'Saved Target does not belong to this Planner';
  end if;

  insert into pwp.operation_targets(
    operation_id,saved_target_id,display_order,label,player_name,village_name,
    alliance_name,tribe,x,y,population,source_type,source_payload
  )
  values(
    p_operation_id,v_saved_target_id,
    coalesce(nullif(p_target->>'display_order','')::integer,0),
    coalesce(p_target->>'label',''),
    coalesce(p_target->>'player_name',''),
    coalesce(p_target->>'village_name',''),
    coalesce(p_target->>'alliance_name',''),
    coalesce(p_target->>'tribe',''),
    v_x,v_y,
    nullif(p_target->>'population','')::integer,
    v_source_type,
    coalesce(p_target->'source_payload','{}'::jsonb)
  )
  returning * into v_row;

  return jsonb_build_object(
    'id',v_row.id,'operation_id',v_row.operation_id,
    'saved_target_id',v_row.saved_target_id,'display_order',v_row.display_order,
    'label',v_row.label,'player_name',v_row.player_name,'village_name',v_row.village_name,
    'alliance_name',v_row.alliance_name,'tribe',v_row.tribe,
    'x',v_row.x,'y',v_row.y,'population',v_row.population,
    'source_type',v_row.source_type,'is_true',v_row.is_true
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
    'id',t.id,'task_order',t.task_order,'wave_type',t.wave_type,
    'source_village_name',t.source_village_name,'source_x',t.source_x,'source_y',t.source_y,
    'arena_level',t.arena_level,'artifact_boots',t.artifact_boots,
    'troop_snapshot',t.troop_snapshot,'dispatch_at',t.dispatch_at,'arrival_at',t.arrival_at,
    'plan_payload',t.plan_payload,
    'target',jsonb_build_object(
      'id',target.id,'label',target.label,'player_name',target.player_name,
      'village_name',target.village_name,'alliance_name',target.alliance_name,
      'tribe',target.tribe,'x',target.x,'y',target.y,
      'population',target.population,'is_true',target.is_true
    )
  ) order by t.task_order,t.created_at),'[]'::jsonb)
  into v_tasks
  from pwp.tasks t
  join pwp.operation_targets target on target.id=t.operation_target_id and target.operation_id=t.operation_id
  where t.operation_id=v_operation.id and t.participant_id=v_participant_id;

  select coalesce(jsonb_agg(to_jsonb(a) order by a.is_pinned desc,a.created_at desc),'[]'::jsonb)
  into v_announcements
  from pwp.announcements a where a.operation_id=v_operation.id;

  return jsonb_build_object(
    'participant',jsonb_build_object(
      'id',v_participant.id,'display_name',v_participant.display_name,
      'profile_payload',v_participant.profile_payload,'army_payload',v_participant.army_payload,
      'army_updated_at',v_participant.army_updated_at
    ),
    'operation',jsonb_build_object(
      'id',v_operation.id,'operation_name',v_operation.operation_name,
      'server_label',v_operation.server_label,'world_speed',v_operation.world_speed,
      'map_size',v_operation.map_size,'server_timezone',v_operation.server_timezone,
      'status',v_operation.status,'target_arrival_at',v_operation.target_arrival_at
    ),
    'tasks',v_tasks,'announcements',v_announcements
  );
end;
$function$;
