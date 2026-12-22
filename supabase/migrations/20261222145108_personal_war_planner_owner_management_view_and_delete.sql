-- Owner oversight: allow the system Owner to inspect every Planner workspace
-- and its operations without impersonating the Planner. Deleting a Planner is
-- permanent and cascades through all of its operations and related records.

create or replace function pwp_private.owner_list_planner_operations(
  p_planner_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid := pwp_private.require_owner();
  v_planner pwp.planners%rowtype;
  v_operations jsonb;
begin
  select * into v_planner
  from pwp.planners p
  where p.id=p_planner_id
    and p.owner_user_id=v_owner_id;

  if v_planner.id is null then
    raise exception 'Planner not found in this Owner workspace';
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id',o.id,
      'operation_name',o.operation_name,
      'server_label',o.server_label,
      'world_speed',o.world_speed,
      'map_size',o.map_size,
      'server_timezone',o.server_timezone,
      'status',o.status,
      'target_arrival_at',o.target_arrival_at,
      'created_at',o.created_at,
      'updated_at',o.updated_at,
      'target_count',(select count(*)::integer from pwp.operation_targets t where t.operation_id=o.id),
      'participant_count',(select count(*)::integer from pwp.operation_participants p where p.operation_id=o.id),
      'active_participant_count',(select count(*)::integer from pwp.operation_participants p where p.operation_id=o.id and p.revoked_at is null),
      'assignment_count',(select count(*)::integer from pwp.tasks t where t.operation_id=o.id),
      'announcement_count',(select count(*)::integer from pwp.announcements a where a.operation_id=o.id),
      'commander_assignment_count',coalesce(jsonb_array_length(o.settings_payload #> '{commander_plan,tasks}'),0)
    ) order by o.updated_at desc
  ),'[]'::jsonb)
  into v_operations
  from pwp.operations o
  where o.planner_id=p_planner_id;

  return jsonb_build_object(
    'planner',jsonb_build_object(
      'id',v_planner.id,
      'display_name',v_planner.display_name,
      'created_at',v_planner.created_at
    ),
    'operations',v_operations
  );
end;
$function$;

create or replace function pwp_private.owner_get_operation(
  p_operation_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid := pwp_private.require_owner();
  v_operation pwp.operations%rowtype;
  v_planner_name text;
  v_targets jsonb;
  v_participants jsonb;
  v_tasks jsonb;
  v_announcements jsonb;
begin
  select o.*
  into v_operation
  from pwp.operations o
  join pwp.planners p on p.id=o.planner_id
  where o.id=p_operation_id
    and p.owner_user_id=v_owner_id;

  if v_operation.id is null then
    raise exception 'Operation not found in this Owner workspace';
  end if;

  select p.display_name into v_planner_name
  from pwp.planners p
  where p.id=v_operation.planner_id
    and p.owner_user_id=v_owner_id;

  select coalesce(jsonb_agg(
    to_jsonb(t)-'source_payload'
    order by t.display_order,t.created_at
  ),'[]'::jsonb)
  into v_targets
  from pwp.operation_targets t
  where t.operation_id=p_operation_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,
    'display_name',p.display_name,
    'profile_payload',p.profile_payload,
    'army_payload',p.army_payload,
    'army_updated_at',p.army_updated_at,
    'report_edit_status',p.report_edit_status,
    'report_edit_requested_at',p.report_edit_requested_at,
    'report_edit_reviewed_at',p.report_edit_reviewed_at,
    'revoked_at',p.revoked_at,
    'created_at',p.created_at,
    'updated_at',p.updated_at
  ) order by p.created_at),'[]'::jsonb)
  into v_participants
  from pwp.operation_participants p
  where p.operation_id=p_operation_id;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.task_order,t.created_at),'[]'::jsonb)
  into v_tasks
  from pwp.tasks t
  where t.operation_id=p_operation_id;

  select coalesce(jsonb_agg(to_jsonb(a) order by a.is_pinned desc,a.created_at desc),'[]'::jsonb)
  into v_announcements
  from pwp.announcements a
  where a.operation_id=p_operation_id;

  return jsonb_build_object(
    'planner',jsonb_build_object('id',v_operation.planner_id,'display_name',v_planner_name),
    'operation',to_jsonb(v_operation),
    'targets',v_targets,
    'participants',v_participants,
    'tasks',v_tasks,
    'announcements',v_announcements
  );
end;
$function$;

create or replace function pwp_private.owner_delete_planner(
  p_planner_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid := pwp_private.require_owner();
  v_deleted integer := 0;
begin
  delete from pwp.planners p
  where p.id=p_planner_id
    and p.owner_user_id=v_owner_id;
  get diagnostics v_deleted=row_count;

  if v_deleted=0 then
    raise exception 'Planner not found in this Owner workspace';
  end if;

  -- pwp.operations references planners with ON DELETE CASCADE. Its targets,
  -- participants, announcements and tasks therefore disappear in the same transaction.

  return jsonb_build_object('id',p_planner_id,'deleted',true);
end;
$function$;

-- Keep the old RPC name safe for cached clients: its behavior is now hard delete.
create or replace function pwp_private.owner_revoke_planner(p_planner_id uuid)
returns jsonb
language sql
security definer
set search_path = ''
as $function$
  select pwp_private.owner_delete_planner(p_planner_id);
$function$;

create or replace function public.pwp_owner_list_planner_operations(p_planner_id uuid)
returns jsonb
language sql
set search_path = ''
as $function$
  select pwp_private.owner_list_planner_operations(p_planner_id);
$function$;

create or replace function public.pwp_owner_get_operation(p_operation_id uuid)
returns jsonb
language sql
set search_path = ''
as $function$
  select pwp_private.owner_get_operation(p_operation_id);
$function$;

create or replace function public.pwp_owner_delete_planner(p_planner_id uuid)
returns jsonb
language sql
set search_path = ''
as $function$
  select pwp_private.owner_delete_planner(p_planner_id);
$function$;

-- Cached clients using the old action name also perform a permanent deletion.
create or replace function public.pwp_owner_revoke_planner(p_planner_id uuid)
returns jsonb
language sql
set search_path = ''
as $function$
  select pwp_private.owner_delete_planner(p_planner_id);
$function$;

revoke all on function pwp_private.owner_list_planner_operations(uuid) from public,anon,authenticated;
revoke all on function pwp_private.owner_get_operation(uuid) from public,anon,authenticated;
revoke all on function pwp_private.owner_delete_planner(uuid) from public,anon,authenticated;
revoke all on function pwp_private.owner_revoke_planner(uuid) from public,anon,authenticated;
grant execute on function pwp_private.owner_list_planner_operations(uuid) to authenticated;
grant execute on function pwp_private.owner_get_operation(uuid) to authenticated;
grant execute on function pwp_private.owner_delete_planner(uuid) to authenticated;
grant execute on function pwp_private.owner_revoke_planner(uuid) to authenticated;

revoke all on function public.pwp_owner_list_planner_operations(uuid) from public,anon,authenticated;
revoke all on function public.pwp_owner_get_operation(uuid) from public,anon,authenticated;
revoke all on function public.pwp_owner_delete_planner(uuid) from public,anon,authenticated;
revoke all on function public.pwp_owner_revoke_planner(uuid) from public,anon,authenticated;
grant execute on function public.pwp_owner_list_planner_operations(uuid) to authenticated;
grant execute on function public.pwp_owner_get_operation(uuid) to authenticated;
grant execute on function public.pwp_owner_delete_planner(uuid) to authenticated;
grant execute on function public.pwp_owner_revoke_planner(uuid) to authenticated;

-- Remove workspaces previously soft-revoked by the Owner. Their child records
-- are intentionally deleted as well; the management list now contains active workspaces only.
delete from pwp.planners where revoked_at is not null;
