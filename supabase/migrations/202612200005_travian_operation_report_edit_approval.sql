-- V636 Alliance Operations: lock participant reports after first submission.
-- Existing reports require one-time approval from the operation owner before they can be changed.
-- Approval is consumed by the next successful report submission.

alter table public.travian_operation_participants
  add column if not exists report_edit_status text not null default 'none',
  add column if not exists report_edit_requested_at timestamptz,
  add column if not exists report_edit_reviewed_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname='travian_operation_participants_report_edit_status_check'
      and conrelid='public.travian_operation_participants'::regclass
  ) then
    alter table public.travian_operation_participants
      add constraint travian_operation_participants_report_edit_status_check
      check (report_edit_status in ('none','pending','approved','rejected'));
  end if;
end;
$$;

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
  'plan_payload',p.plan_payload,'report_updated_at',p.report_updated_at,'plan_updated_at',p.plan_updated_at,
  'report_edit_status',p.report_edit_status,'report_edit_requested_at',p.report_edit_requested_at,
  'report_edit_reviewed_at',p.report_edit_reviewed_at,'revoked',p.revoked_at is not null
 ) order by p.created_at),'[]'::jsonb) into v_people
 from public.travian_operation_participants p where p.operation_id=p_operation_id;
 return jsonb_build_object(
  'operation',jsonb_build_object('id',v_op.id,'operation_name',v_op.operation_name,'server_label',v_op.server_label,
   'world_speed',v_op.world_speed,'map_size',v_op.map_size,'server_timezone',v_op.server_timezone,
   'status',v_op.status,'updated_at',v_op.updated_at),
  'planning_payload',coalesce(v_op.planning_payload,'{"schemaVersion":1,"tasks":[]}'::jsonb),
  'participants',v_people);
end;
$$;

create or replace function public.get_travian_operation_participant(p_token text)
returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare v_part public.travian_operation_participants%rowtype; v_op public.travian_operations%rowtype;
begin
 if p_token is null or p_token !~ '^[0-9a-fA-F]{64}$' then
  raise exception 'INVALID_OR_REVOKED_PARTICIPANT_LINK' using errcode='42501';
 end if;
 select * into v_part from public.travian_operation_participants
 where token_hash=public.travian_ops_token_hash(lower(p_token)) and revoked_at is null;
 if not found then raise exception 'INVALID_OR_REVOKED_PARTICIPANT_LINK' using errcode='42501'; end if;
 select * into v_op from public.travian_operations where id=v_part.operation_id and status<>'closed';
 if not found then raise exception 'OPERATION_CLOSED' using errcode='42501'; end if;
 return jsonb_build_object(
  'operation',jsonb_build_object('operation_name',v_op.operation_name,'server_label',v_op.server_label,'world_speed',v_op.world_speed,
   'map_size',v_op.map_size,'server_timezone',v_op.server_timezone,'status',v_op.status),
  'participant',jsonb_build_object('participant_id',v_part.id,'display_name',v_part.display_name,
   'profile_payload',v_part.profile_payload,'army_payload',v_part.army_payload,'plan_payload',v_part.plan_payload,
   'report_updated_at',v_part.report_updated_at,'plan_updated_at',v_part.plan_updated_at,
   'report_edit_status',v_part.report_edit_status,'report_edit_requested_at',v_part.report_edit_requested_at,
   'report_edit_reviewed_at',v_part.report_edit_reviewed_at));
end;
$$;

create or replace function public.request_travian_operation_participant_report_edit(p_token text)
returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare v_part public.travian_operation_participants%rowtype; v_requested_at timestamptz:=now();
begin
 if p_token is null or p_token !~ '^[0-9a-fA-F]{64}$' then
  raise exception 'INVALID_OR_REVOKED_PARTICIPANT_LINK' using errcode='42501';
 end if;
 select p.* into v_part from public.travian_operation_participants p
 join public.travian_operations o on o.id=p.operation_id
 where p.token_hash=public.travian_ops_token_hash(lower(p_token)) and p.revoked_at is null and o.status<>'closed'
 for update of p;
 if not found then raise exception 'INVALID_OR_REVOKED_PARTICIPANT_LINK' using errcode='42501'; end if;
 if v_part.report_updated_at is null then raise exception 'REPORT_NOT_SUBMITTED' using errcode='22023'; end if;
 if v_part.report_edit_status='pending' then raise exception 'REPORT_EDIT_ALREADY_PENDING' using errcode='22023'; end if;
 if v_part.report_edit_status='approved' then raise exception 'REPORT_EDIT_ALREADY_APPROVED' using errcode='22023'; end if;
 update public.travian_operation_participants
 set report_edit_status='pending',report_edit_requested_at=v_requested_at,report_edit_reviewed_at=null,updated_at=v_requested_at
 where id=v_part.id;
 update public.travian_operations set updated_at=v_requested_at where id=v_part.operation_id;
 return jsonb_build_object('requested',true,'status','pending','requested_at',v_requested_at);
end;
$$;

create or replace function public.review_travian_operation_participant_report_edit(p_participant_id uuid,p_approve boolean)
returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare v_user uuid:=auth.uid(); v_part public.travian_operation_participants%rowtype; v_status text; v_reviewed_at timestamptz:=now();
begin
 if v_user is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501'; end if;
 if p_approve is null then raise exception 'INVALID_REPORT_EDIT_DECISION' using errcode='22023'; end if;
 select p.* into v_part from public.travian_operation_participants p
 join public.travian_operations o on o.id=p.operation_id
 where p.id=p_participant_id and o.owner_user_id=v_user and o.status<>'closed' and p.revoked_at is null
 for update of p;
 if not found then raise exception 'PARTICIPANT_NOT_FOUND_OR_FORBIDDEN' using errcode='42501'; end if;
 if v_part.report_updated_at is null or v_part.report_edit_status<>'pending' then
  raise exception 'REPORT_EDIT_REQUEST_NOT_PENDING' using errcode='22023';
 end if;
 v_status:=case when p_approve then 'approved' else 'rejected' end;
 update public.travian_operation_participants
 set report_edit_status=v_status,report_edit_reviewed_at=v_reviewed_at,updated_at=v_reviewed_at where id=v_part.id;
 update public.travian_operations set updated_at=v_reviewed_at where id=v_part.operation_id;
 return jsonb_build_object('participant_id',v_part.id,'status',v_status,'reviewed_at',v_reviewed_at);
end;
$$;

create or replace function public.submit_travian_operation_participant_report(p_token text,p_profile jsonb,p_army jsonb)
returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare v_part public.travian_operation_participants%rowtype; v_updated_at timestamptz:=now();
begin
 if p_token is null or p_token !~ '^[0-9a-fA-F]{64}$' then
  raise exception 'INVALID_OR_REVOKED_PARTICIPANT_LINK' using errcode='42501';
 end if;
 if jsonb_typeof(coalesce(p_profile,'{}'::jsonb))<>'object' or jsonb_typeof(coalesce(p_army,'{}'::jsonb))<>'object' then
  raise exception 'INVALID_REPORT_PAYLOAD' using errcode='22023';
 end if;
 if octet_length(coalesce(p_profile,'{}'::jsonb)::text)+octet_length(coalesce(p_army,'{}'::jsonb)::text)>2097152 then
  raise exception 'REPORT_TOO_LARGE' using errcode='22023';
 end if;
 select p.* into v_part from public.travian_operation_participants p
 join public.travian_operations o on o.id=p.operation_id
 where p.token_hash=public.travian_ops_token_hash(lower(p_token)) and p.revoked_at is null and o.status<>'closed'
 for update of p;
 if not found then raise exception 'INVALID_OR_REVOKED_PARTICIPANT_LINK' using errcode='42501'; end if;
 if v_part.report_updated_at is not null and v_part.report_edit_status<>'approved' then
  raise exception 'REPORT_EDIT_APPROVAL_REQUIRED' using errcode='42501';
 end if;
 update public.travian_operation_participants
 set profile_payload=coalesce(p_profile,'{}'::jsonb),army_payload=coalesce(p_army,'{}'::jsonb),
     report_updated_at=v_updated_at,report_edit_status='none',report_edit_requested_at=null,
     report_edit_reviewed_at=null,updated_at=v_updated_at where id=v_part.id;
 update public.travian_operations set updated_at=v_updated_at where id=v_part.operation_id;
 return jsonb_build_object('saved',true,'participant_id',v_part.id,'updated_at',v_updated_at,'report_edit_status','none');
end;
$$;

revoke all on function public.get_travian_operation_dashboard(uuid) from public,anon,authenticated;
revoke all on function public.get_travian_operation_participant(text) from public,anon,authenticated;
revoke all on function public.submit_travian_operation_participant_report(text,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.request_travian_operation_participant_report_edit(text) from public,anon,authenticated;
revoke all on function public.review_travian_operation_participant_report_edit(uuid,boolean) from public,anon,authenticated;
grant execute on function public.get_travian_operation_dashboard(uuid) to authenticated;
grant execute on function public.get_travian_operation_participant(text) to anon,authenticated;
grant execute on function public.submit_travian_operation_participant_report(text,jsonb,jsonb) to anon,authenticated;
grant execute on function public.request_travian_operation_participant_report_edit(text) to anon,authenticated;
grant execute on function public.review_travian_operation_participant_report_edit(uuid,boolean) to authenticated;
