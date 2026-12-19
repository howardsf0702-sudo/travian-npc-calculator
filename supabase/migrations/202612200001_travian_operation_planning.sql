-- V601 Alliance Operations: commander task / wave planning without troop inventory math.
-- Participant reports are reference estimates only. Actual dispatched counts are not tracked or reserved.

alter table public.travian_operations
  add column if not exists planning_payload jsonb not null default '{"schemaVersion":1,"tasks":[]}'::jsonb;

create or replace function public.get_travian_operation_dashboard(p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare v_user uuid:=auth.uid(); v_op public.travian_operations%rowtype; v_people jsonb;
begin
 if v_user is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501'; end if;
 select * into v_op from public.travian_operations where id=p_operation_id and owner_user_id=v_user;
 if not found then raise exception 'OPERATION_NOT_FOUND_OR_FORBIDDEN' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'participant_id',p.id,'display_name',p.display_name,'profile_payload',p.profile_payload,'army_payload',p.army_payload,
  'plan_payload',p.plan_payload,'report_updated_at',p.report_updated_at,'plan_updated_at',p.plan_updated_at,'revoked',p.revoked_at is not null
 ) order by p.created_at),'[]'::jsonb) into v_people
 from public.travian_operation_participants p where p.operation_id=p_operation_id;
 return jsonb_build_object('operation',jsonb_build_object(
  'id',v_op.id,'operation_name',v_op.operation_name,'server_label',v_op.server_label,'world_speed',v_op.world_speed,
  'map_size',v_op.map_size,'server_timezone',v_op.server_timezone,'status',v_op.status,'updated_at',v_op.updated_at
 ),'planning_payload',coalesce(v_op.planning_payload,'{"schemaVersion":1,"tasks":[]}'::jsonb),'participants',v_people);
end $$;

create or replace function public.save_travian_operation_planning(
 p_operation_id uuid,
 p_planning_payload jsonb,
 p_participant_plans jsonb
) returns jsonb
language plpgsql security definer set search_path=public,extensions
as $$
declare
 v_user uuid:=auth.uid();
 v_op public.travian_operations%rowtype;
 v_item jsonb;
 v_rows integer;
 v_count integer:=0;
begin
 if v_user is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501'; end if;

 select * into v_op
 from public.travian_operations
 where id=p_operation_id and owner_user_id=v_user and status<>'closed'
 for update;
 if not found then raise exception 'OPERATION_NOT_FOUND_OR_FORBIDDEN' using errcode='42501'; end if;

 if jsonb_typeof(coalesce(p_planning_payload,'{}'::jsonb))<>'object'
    or jsonb_typeof(coalesce(p_planning_payload->'tasks','[]'::jsonb))<>'array'
    or octet_length(coalesce(p_planning_payload,'{}'::jsonb)::text)>2097152
 then raise exception 'INVALID_OPERATION_PLANNING' using errcode='22023'; end if;

 if jsonb_typeof(coalesce(p_participant_plans,'[]'::jsonb))<>'array'
    or jsonb_array_length(coalesce(p_participant_plans,'[]'::jsonb))>100
    or octet_length(coalesce(p_participant_plans,'[]'::jsonb)::text)>2097152
 then raise exception 'INVALID_PARTICIPANT_PLANS' using errcode='22023'; end if;

 for v_item in select value from jsonb_array_elements(coalesce(p_participant_plans,'[]'::jsonb)) loop
  if jsonb_typeof(coalesce(v_item->'plan_payload','{}'::jsonb))<>'object' then
   raise exception 'INVALID_PARTICIPANT_PLAN_PAYLOAD' using errcode='22023';
  end if;
  update public.travian_operation_participants
  set plan_payload=coalesce(v_item->'plan_payload','{}'::jsonb),plan_updated_at=now(),updated_at=now()
  where id=(v_item->>'participant_id')::uuid
    and operation_id=p_operation_id and revoked_at is null;
  get diagnostics v_rows=row_count;
  if v_rows=0 then raise exception 'PARTICIPANT_NOT_FOUND_OR_REVOKED' using errcode='22023'; end if;
  v_count:=v_count+v_rows;
 end loop;

 update public.travian_operations
 set planning_payload=coalesce(p_planning_payload,'{"schemaVersion":1,"tasks":[]}'::jsonb),
     status='published',updated_at=now()
 where id=p_operation_id;

 return jsonb_build_object('saved',true,'participants_updated',v_count,'updated_at',now());
end $$;

revoke all on function public.save_travian_operation_planning(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.get_travian_operation_dashboard(uuid) to authenticated;
grant execute on function public.save_travian_operation_planning(uuid,jsonb,jsonb) to authenticated;
