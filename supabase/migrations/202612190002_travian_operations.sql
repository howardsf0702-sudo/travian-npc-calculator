-- V595 Alliance Operations: isolated private participant portals and reporting.
-- Standalone migration. Do not run the retired V594 raid-room SQL.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.travian_operations (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  operation_name text not null check (char_length(operation_name) between 1 and 100),
  server_label text not null default '',
  world_speed numeric not null default 2 check (world_speed > 0 and world_speed <= 100),
  map_size integer not null default 401 check (map_size in (401, 801)),
  server_timezone text not null default 'UTC',
  status text not null default 'collecting' check (status in ('collecting','planning','published','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.travian_operation_participants (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.travian_operations(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  token_hash text not null unique,
  profile_payload jsonb not null default '{}'::jsonb,
  army_payload jsonb not null default '{}'::jsonb,
  plan_payload jsonb not null default '{}'::jsonb,
  report_updated_at timestamptz,
  plan_updated_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists travian_operations_owner_updated_idx on public.travian_operations(owner_user_id,updated_at desc);
create index if not exists travian_operation_participants_operation_idx on public.travian_operation_participants(operation_id,created_at);
create index if not exists travian_operation_participants_token_hash_idx on public.travian_operation_participants(token_hash);
alter table public.travian_operations enable row level security;
alter table public.travian_operation_participants enable row level security;
revoke all on table public.travian_operations from public,anon,authenticated;
revoke all on table public.travian_operation_participants from public,anon,authenticated;

create or replace function public.travian_ops_token_hash(p_token text)
returns text language sql immutable strict security definer set search_path=public,extensions
as $$ select encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex'); $$;

create or replace function public.list_travian_operations()
returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare v_user uuid:=auth.uid(); v_result jsonb;
begin
 if v_user is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',o.id,'operation_name',o.operation_name,'server_label',o.server_label,'world_speed',o.world_speed,
  'map_size',o.map_size,'server_timezone',o.server_timezone,'status',o.status,'updated_at',o.updated_at,
  'participant_count',(select count(*) from public.travian_operation_participants p where p.operation_id=o.id and p.revoked_at is null)
 ) order by o.updated_at desc),'[]'::jsonb) into v_result
 from public.travian_operations o where o.owner_user_id=v_user;
 return v_result;
end $$;

create or replace function public.create_travian_operation(
 p_operation_name text,p_server_label text,p_world_speed numeric,p_map_size integer,p_server_timezone text,p_participants jsonb default '[]'::jsonb
) returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare v_user uuid:=auth.uid(); v_op public.travian_operations%rowtype; v_item jsonb; v_name text; v_token text;
 v_participant public.travian_operation_participants%rowtype; v_rows jsonb:='[]'::jsonb;
begin
 if v_user is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501'; end if;
 if char_length(trim(coalesce(p_operation_name,''))) not between 1 and 100 then raise exception 'INVALID_OPERATION_NAME' using errcode='22023'; end if;
 if coalesce(p_world_speed,0)<=0 or p_world_speed>100 then raise exception 'INVALID_WORLD_SPEED' using errcode='22023'; end if;
 if p_map_size is null or p_map_size not in (401,801) then raise exception 'INVALID_MAP_SIZE' using errcode='22023'; end if;
 if jsonb_typeof(coalesce(p_participants,'[]'::jsonb))<>'array' or jsonb_array_length(coalesce(p_participants,'[]'::jsonb))>100 then raise exception 'INVALID_PARTICIPANT_LIST' using errcode='22023'; end if;
 insert into public.travian_operations(owner_user_id,operation_name,server_label,world_speed,map_size,server_timezone)
 values(v_user,trim(p_operation_name),left(trim(coalesce(p_server_label,'')),80),p_world_speed,p_map_size,left(trim(coalesce(p_server_timezone,'UTC')),64))
 returning * into v_op;
 for v_item in select value from jsonb_array_elements(coalesce(p_participants,'[]'::jsonb)) loop
  v_name:=left(trim(coalesce(v_item->>'display_name',v_item->>'name','')),80);
  if v_name='' then continue; end if;
  v_token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  insert into public.travian_operation_participants(operation_id,display_name,token_hash)
  values(v_op.id,v_name,public.travian_ops_token_hash(v_token)) returning * into v_participant;
  v_rows:=v_rows||jsonb_build_array(jsonb_build_object('participant_id',v_participant.id,'display_name',v_name,'token',v_token));
 end loop;
 return jsonb_build_object('operation_id',v_op.id,'operation_name',v_op.operation_name,'participants',v_rows);
end $$;

create or replace function public.add_travian_operation_participant(p_operation_id uuid,p_display_name text)
returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare v_user uuid:=auth.uid(); v_token text; v_part public.travian_operation_participants%rowtype;
begin
 if v_user is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501'; end if;
 if char_length(trim(coalesce(p_display_name,''))) not between 1 and 80 then raise exception 'INVALID_PARTICIPANT_NAME' using errcode='22023'; end if;
 if not exists(select 1 from public.travian_operations where id=p_operation_id and owner_user_id=v_user and status<>'closed') then raise exception 'OPERATION_NOT_FOUND_OR_FORBIDDEN' using errcode='42501'; end if;
 v_token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into public.travian_operation_participants(operation_id,display_name,token_hash)
 values(p_operation_id,trim(p_display_name),public.travian_ops_token_hash(v_token)) returning * into v_part;
 update public.travian_operations set updated_at=now() where id=p_operation_id;
 return jsonb_build_object('participant_id',v_part.id,'display_name',v_part.display_name,'token',v_token);
end $$;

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
 ),'participants',v_people);
end $$;

create or replace function public.get_travian_operation_participant(p_token text)
returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare v_part public.travian_operation_participants%rowtype; v_op public.travian_operations%rowtype;
begin
 if p_token is null or p_token !~ '^[0-9a-fA-F]{64}$' then raise exception 'INVALID_OR_REVOKED_PARTICIPANT_LINK' using errcode='42501'; end if;
 select * into v_part from public.travian_operation_participants
 where token_hash=public.travian_ops_token_hash(lower(p_token)) and revoked_at is null;
 if not found then raise exception 'INVALID_OR_REVOKED_PARTICIPANT_LINK' using errcode='42501'; end if;
 select * into v_op from public.travian_operations where id=v_part.operation_id and status<>'closed';
 if not found then raise exception 'OPERATION_CLOSED' using errcode='42501'; end if;
 return jsonb_build_object('operation',jsonb_build_object(
  'operation_name',v_op.operation_name,'server_label',v_op.server_label,'world_speed',v_op.world_speed,
  'map_size',v_op.map_size,'server_timezone',v_op.server_timezone,'status',v_op.status
 ),'participant',jsonb_build_object(
  'participant_id',v_part.id,'display_name',v_part.display_name,'profile_payload',v_part.profile_payload,
  'army_payload',v_part.army_payload,'plan_payload',v_part.plan_payload,
  'report_updated_at',v_part.report_updated_at,'plan_updated_at',v_part.plan_updated_at
 ));
end $$;

create or replace function public.submit_travian_operation_participant_report(p_token text,p_profile jsonb,p_army jsonb)
returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare v_id uuid;
begin
 if p_token is null or p_token !~ '^[0-9a-fA-F]{64}$' then raise exception 'INVALID_OR_REVOKED_PARTICIPANT_LINK' using errcode='42501'; end if;
 if jsonb_typeof(coalesce(p_profile,'{}'::jsonb))<>'object' or jsonb_typeof(coalesce(p_army,'{}'::jsonb))<>'object' then raise exception 'INVALID_REPORT_PAYLOAD' using errcode='22023'; end if;
 if octet_length(coalesce(p_profile,'{}'::jsonb)::text)+octet_length(coalesce(p_army,'{}'::jsonb)::text)>2097152 then raise exception 'REPORT_TOO_LARGE' using errcode='22023'; end if;
 update public.travian_operation_participants p
 set profile_payload=coalesce(p_profile,'{}'::jsonb),army_payload=coalesce(p_army,'{}'::jsonb),report_updated_at=now(),updated_at=now()
 where p.token_hash=public.travian_ops_token_hash(lower(p_token)) and p.revoked_at is null
 and exists(select 1 from public.travian_operations o where o.id=p.operation_id and o.status<>'closed')
 returning p.id into v_id;
 if v_id is null then raise exception 'INVALID_OR_REVOKED_PARTICIPANT_LINK' using errcode='42501'; end if;
 return jsonb_build_object('saved',true,'participant_id',v_id,'updated_at',now());
end $$;

create or replace function public.save_travian_operation_plans(p_operation_id uuid,p_plans jsonb)
returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare v_user uuid:=auth.uid(); v_item jsonb; v_rows integer; v_count integer:=0;
begin
 if v_user is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501'; end if;
 if not exists(select 1 from public.travian_operations where id=p_operation_id and owner_user_id=v_user and status<>'closed') then raise exception 'OPERATION_NOT_FOUND_OR_FORBIDDEN' using errcode='42501'; end if;
 if jsonb_typeof(coalesce(p_plans,'[]'::jsonb))<>'array' or octet_length(coalesce(p_plans,'[]'::jsonb)::text)>2097152 then raise exception 'INVALID_PLAN_PAYLOAD' using errcode='22023'; end if;
 for v_item in select value from jsonb_array_elements(coalesce(p_plans,'[]'::jsonb)) loop
  update public.travian_operation_participants set plan_payload=coalesce(v_item->'plan_payload','{}'::jsonb),plan_updated_at=now(),updated_at=now()
  where id=(v_item->>'participant_id')::uuid and operation_id=p_operation_id and revoked_at is null;
  get diagnostics v_rows=row_count;
  if v_rows=0 then raise exception 'PARTICIPANT_NOT_FOUND_OR_REVOKED' using errcode='22023'; end if;
  v_count:=v_count+v_rows;
 end loop;
 update public.travian_operations set status='published',updated_at=now() where id=p_operation_id;
 return jsonb_build_object('saved',true,'participant_plans_updated',v_count);
end $$;

create or replace function public.revoke_travian_operation_participant(p_participant_id uuid)
returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare v_user uuid:=auth.uid(); v_operation_id uuid;
begin
 if v_user is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501'; end if;
 update public.travian_operation_participants p set revoked_at=coalesce(p.revoked_at,now()),updated_at=now()
 from public.travian_operations o where p.id=p_participant_id and o.id=p.operation_id and o.owner_user_id=v_user
 returning p.operation_id into v_operation_id;
 if v_operation_id is null then raise exception 'PARTICIPANT_NOT_FOUND_OR_FORBIDDEN' using errcode='42501'; end if;
 update public.travian_operations set updated_at=now() where id=v_operation_id;
 return jsonb_build_object('revoked',true,'participant_id',p_participant_id);
end $$;

revoke all on function public.travian_ops_token_hash(text) from public,anon,authenticated;
revoke all on function public.list_travian_operations() from public,anon,authenticated;
revoke all on function public.create_travian_operation(text,text,numeric,integer,text,jsonb) from public,anon,authenticated;
revoke all on function public.add_travian_operation_participant(uuid,text) from public,anon,authenticated;
revoke all on function public.get_travian_operation_dashboard(uuid) from public,anon,authenticated;
revoke all on function public.get_travian_operation_participant(text) from public,anon,authenticated;
revoke all on function public.submit_travian_operation_participant_report(text,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.save_travian_operation_plans(uuid,jsonb) from public,anon,authenticated;
revoke all on function public.revoke_travian_operation_participant(uuid) from public,anon,authenticated;
grant execute on function public.list_travian_operations() to authenticated;
grant execute on function public.create_travian_operation(text,text,numeric,integer,text,jsonb) to authenticated;
grant execute on function public.add_travian_operation_participant(uuid,text) to authenticated;
grant execute on function public.get_travian_operation_dashboard(uuid) to authenticated;
grant execute on function public.get_travian_operation_participant(text) to anon,authenticated;
grant execute on function public.submit_travian_operation_participant_report(text,jsonb,jsonb) to anon,authenticated;
grant execute on function public.save_travian_operation_plans(uuid,jsonb) to authenticated;
grant execute on function public.revoke_travian_operation_participant(uuid) to authenticated;
