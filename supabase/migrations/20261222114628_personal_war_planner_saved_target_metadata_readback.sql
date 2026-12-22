
-- Include multilingual alliance and tribe fields when Planner reloads Saved Targets.
create or replace function pwp_private.planner_get_operation(p_token text,p_operation_id uuid)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path=''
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
    'id',p.id,'display_name',p.display_name,
    'token',case when p.revoked_at is null
      then extensions.pgp_sym_decrypt(decode(p.token_ciphertext,'base64'),v_key) else null end,
    'profile_payload',p.profile_payload,'army_payload',p.army_payload,
    'army_updated_at',p.army_updated_at,'revoked_at',p.revoked_at,'created_at',p.created_at
  ) order by p.created_at),'[]'::jsonb)
  into v_participants from pwp.operation_participants p where p.operation_id=p_operation_id;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.task_order,t.created_at),'[]'::jsonb)
  into v_tasks from pwp.tasks t where t.operation_id=p_operation_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',s.id,'label',s.label,'player_name',s.player_name,
    'village_name',s.village_name,'alliance_name',s.alliance_name,'tribe',s.tribe,
    'x',s.x,'y',s.y,'population',s.population
  ) order by s.updated_at desc),'[]'::jsonb)
  into v_saved_targets from pwp.saved_targets s where s.planner_id=v_planner_id;

  select coalesce(jsonb_agg(to_jsonb(a) order by a.is_pinned desc,a.created_at desc),'[]'::jsonb)
  into v_announcements from pwp.announcements a where a.operation_id=p_operation_id;

  return jsonb_build_object(
    'operation',to_jsonb(v_operation),'targets',v_targets,'saved_targets',v_saved_targets,
    'participants',v_participants,'tasks',v_tasks,'announcements',v_announcements
  );
end;
$function$;
