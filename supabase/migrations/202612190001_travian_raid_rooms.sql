-- Travian Toolkit V594: Alliance shared raid rooms.
-- Run once in the Supabase SQL Editor for the project's existing Supabase instance.
-- Shared room data is deliberately isolated from toolkit_sync_data and personal user sync.

create table if not exists public.travian_raid_rooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  room_name text not null check (char_length(btrim(room_name)) between 1 and 60),
  server_label text not null default '',
  invite_code text not null unique check (invite_code ~ '^[A-Z0-9]{12}$'),
  task_payload jsonb not null default '{"version":1,"rows":[]}'::jsonb
    check (jsonb_typeof(task_payload) = 'object'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_updated_by uuid references auth.users(id) on delete set null
);

create table if not exists public.travian_raid_room_members (
  room_id uuid not null references public.travian_raid_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('commander','member')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index if not exists travian_raid_room_members_user_idx
  on public.travian_raid_room_members(user_id, joined_at desc);

alter table public.travian_raid_rooms enable row level security;
alter table public.travian_raid_room_members enable row level security;

-- No direct table access from browser clients. All operations pass through the
-- SECURITY DEFINER RPCs below, which validate auth.uid() and room membership.
revoke all on table public.travian_raid_rooms from public, anon, authenticated;
revoke all on table public.travian_raid_room_members from public, anon, authenticated;

create or replace function public.create_travian_raid_room(
  p_room_name text,
  p_server_label text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_room public.travian_raid_rooms%rowtype;
  v_name text := btrim(coalesce(p_room_name, ''));
  v_server text := left(btrim(coalesce(p_server_label, '')), 80);
  v_code text;
  v_inserted boolean := false;
  v_attempt integer;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 60 then
    raise exception 'ROOM_NAME_INVALID';
  end if;

  for v_attempt in 1..5 loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
    begin
      insert into public.travian_raid_rooms(owner_id, room_name, server_label, invite_code)
      values (v_user_id, v_name, v_server, v_code)
      returning * into v_room;
      v_inserted := true;
    exception when unique_violation then
      v_inserted := false;
    end;
    exit when v_inserted;
  end loop;

  if not v_inserted then
    raise exception 'INVITE_CODE_GENERATION_FAILED';
  end if;

  insert into public.travian_raid_room_members(room_id, user_id, role)
  values (v_room.id, v_user_id, 'commander');

  return jsonb_build_object(
    'id', v_room.id,
    'room_name', v_room.room_name,
    'server_label', v_room.server_label,
    'invite_code', v_room.invite_code,
    'role', 'commander',
    'task_payload', v_room.task_payload,
    'updated_at', v_room.updated_at,
    'member_count', 1
  );
end;
$$;

create or replace function public.join_travian_raid_room(p_invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_room public.travian_raid_rooms%rowtype;
  v_role text;
  v_member_count integer;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if char_length(btrim(coalesce(p_invite_code, ''))) <> 12 then
    raise exception 'INVITE_CODE_INVALID';
  end if;

  select * into v_room
  from public.travian_raid_rooms
  where invite_code = upper(btrim(p_invite_code))
    and is_active = true;

  if not found then
    raise exception 'ROOM_NOT_FOUND_OR_CLOSED';
  end if;

  -- Serialize joins per room so concurrent requests cannot exceed the member cap.
  perform pg_advisory_xact_lock(hashtextextended(v_room.id::text, 0));

  select role into v_role
  from public.travian_raid_room_members
  where room_id = v_room.id and user_id = v_user_id;

  if v_role is null then
    select count(*) into v_member_count
    from public.travian_raid_room_members
    where room_id = v_room.id;

    if v_member_count >= 50 then
      raise exception 'ROOM_MEMBER_LIMIT_REACHED';
    end if;

    insert into public.travian_raid_room_members(room_id, user_id, role)
    values (v_room.id, v_user_id, 'member')
    on conflict (room_id, user_id) do nothing;

    v_role := 'member';
  end if;

  return jsonb_build_object(
    'id', v_room.id,
    'room_name', v_room.room_name,
    'server_label', v_room.server_label,
    'invite_code', case when v_role = 'commander' then v_room.invite_code else null end,
    'role', v_role,
    'task_payload', v_room.task_payload,
    'updated_at', v_room.updated_at,
    'member_count', (select count(*) from public.travian_raid_room_members where room_id = v_room.id)
  );
end;
$$;

create or replace function public.list_travian_raid_rooms()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_rooms jsonb;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'room_name', r.room_name,
        'server_label', r.server_label,
        'invite_code', case when m.role = 'commander' then r.invite_code else null end,
        'role', m.role,
        'task_payload', r.task_payload,
        'updated_at', r.updated_at,
        'member_count', (
          select count(*) from public.travian_raid_room_members all_members
          where all_members.room_id = r.id
        )
      )
      order by r.updated_at desc
    ),
    '[]'::jsonb
  )
  into v_rooms
  from public.travian_raid_rooms r
  join public.travian_raid_room_members m
    on m.room_id = r.id and m.user_id = v_user_id
  where r.is_active = true;

  return v_rooms;
end;
$$;

create or replace function public.save_travian_raid_room_tasks(
  p_room_id uuid,
  p_task_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_updated_at timestamptz;
  v_task_count integer;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if p_task_payload is null
     or jsonb_typeof(p_task_payload) <> 'object'
     or coalesce(jsonb_typeof(p_task_payload -> 'rows'), 'null') <> 'array' then
    raise exception 'TASK_PAYLOAD_INVALID';
  end if;

  v_task_count := jsonb_array_length(p_task_payload -> 'rows');
  if v_task_count > 500 or octet_length(p_task_payload::text) > 2097152 then
    raise exception 'TASK_PAYLOAD_TOO_LARGE';
  end if;

  update public.travian_raid_rooms r
  set task_payload = p_task_payload,
      updated_at = now(),
      last_updated_by = v_user_id
  where r.id = p_room_id
    and r.owner_id = v_user_id
    and r.is_active = true
    and exists (
      select 1
      from public.travian_raid_room_members m
      where m.room_id = r.id
        and m.user_id = v_user_id
        and m.role = 'commander'
    )
  returning r.updated_at into v_updated_at;

  if v_updated_at is null then
    raise exception 'COMMANDER_PERMISSION_REQUIRED';
  end if;

  return jsonb_build_object(
    'id', p_room_id,
    'updated_at', v_updated_at,
    'task_count', v_task_count
  );
end;
$$;

create or replace function public.leave_travian_raid_room(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_deleted integer;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  delete from public.travian_raid_room_members
  where room_id = p_room_id
    and user_id = v_user_id
    and role = 'member';

  get diagnostics v_deleted = row_count;
  if v_deleted = 0 then
    raise exception 'MEMBER_ONLY_LEAVE';
  end if;

  return jsonb_build_object('left', true, 'room_id', p_room_id);
end;
$$;

create or replace function public.close_travian_raid_room(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_closed integer;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  update public.travian_raid_rooms
  set is_active = false,
      updated_at = now(),
      last_updated_by = v_user_id
  where id = p_room_id and owner_id = v_user_id and is_active = true;

  get diagnostics v_closed = row_count;
  if v_closed = 0 then
    raise exception 'COMMANDER_PERMISSION_REQUIRED';
  end if;

  return jsonb_build_object('closed', true, 'room_id', p_room_id);
end;
$$;

revoke all on function public.create_travian_raid_room(text, text) from public, anon, authenticated;
revoke all on function public.join_travian_raid_room(text) from public, anon, authenticated;
revoke all on function public.list_travian_raid_rooms() from public, anon, authenticated;
revoke all on function public.save_travian_raid_room_tasks(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.leave_travian_raid_room(uuid) from public, anon, authenticated;
revoke all on function public.close_travian_raid_room(uuid) from public, anon, authenticated;

grant execute on function public.create_travian_raid_room(text, text) to authenticated;
grant execute on function public.join_travian_raid_room(text) to authenticated;
grant execute on function public.list_travian_raid_rooms() to authenticated;
grant execute on function public.save_travian_raid_room_tasks(uuid, jsonb) to authenticated;
grant execute on function public.leave_travian_raid_room(uuid) to authenticated;
grant execute on function public.close_travian_raid_room(uuid) to authenticated;
