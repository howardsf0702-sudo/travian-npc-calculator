-- V704: fixed personal player portals across independent Alliance Operations.
-- Each roster player gets one owner-scoped bearer URL; operation participant rows remain isolated.
-- Legacy #alliance/{token} routes and RPCs remain available for already-sent links.

create table if not exists public.travian_player_portals (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  roster_player_id text not null check (char_length(btrim(roster_player_id)) between 1 and 100),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  token_ciphertext text,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_user_id, roster_player_id)
);

alter table public.travian_player_portals enable row level security;
alter table public.travian_player_portals force row level security;
revoke all on table public.travian_player_portals from public, anon, authenticated;

alter table public.travian_operation_participants
  add column if not exists owner_player_portal_id uuid
    references public.travian_player_portals(id) on delete set null;

create index if not exists travian_player_portals_owner_updated_idx
  on public.travian_player_portals(owner_user_id, updated_at desc);
create index if not exists travian_operation_participants_player_portal_idx
  on public.travian_operation_participants(owner_player_portal_id, operation_id)
  where owner_player_portal_id is not null;
create unique index if not exists travian_operation_participants_operation_player_portal_uq
  on public.travian_operation_participants(operation_id, owner_player_portal_id)
  where owner_player_portal_id is not null and revoked_at is null;

create or replace function pwp_private.ensure_travian_player_portal(
  p_owner_user_id uuid,
  p_roster_player_id text,
  p_display_name text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_roster_id text := btrim(coalesce(p_roster_player_id, ''));
  v_name text := btrim(coalesce(p_display_name, ''));
  v_portal public.travian_player_portals%rowtype;
  v_token text;
  v_key text;
begin
  if p_owner_user_id is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;
  if char_length(v_roster_id) not between 1 and 100 then
    raise exception 'INVALID_ROSTER_PLAYER_ID' using errcode = '22023';
  end if;
  if char_length(v_name) not between 1 and 80 then
    raise exception 'INVALID_PLAYER_NAME' using errcode = '22023';
  end if;

  select s.decrypted_secret into v_key
  from vault.decrypted_secrets s
  where s.name = 'travian_ops_private_link_encryption_key'
  order by s.created_at desc
  limit 1;
  if coalesce(v_key, '') = '' then
    raise exception 'PLAYER_PORTAL_ENCRYPTION_KEY_UNAVAILABLE';
  end if;

  select * into v_portal
  from public.travian_player_portals p
  where p.owner_user_id = p_owner_user_id
    and p.roster_player_id = v_roster_id
  for update;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  if not found then
    insert into public.travian_player_portals (
      owner_user_id, roster_player_id, display_name, token_hash, token_ciphertext
    )
    values (
      p_owner_user_id,
      v_roster_id,
      v_name,
      public.travian_ops_token_hash(v_token),
      encode(extensions.pgp_sym_encrypt(v_token, v_key, 'cipher-algo=aes256,compress-algo=0'), 'base64')
    )
    returning * into v_portal;
  elsif v_portal.revoked_at is not null or v_portal.token_ciphertext is null then
    update public.travian_player_portals p
    set display_name = v_name,
        token_hash = public.travian_ops_token_hash(v_token),
        token_ciphertext = encode(extensions.pgp_sym_encrypt(v_token, v_key, 'cipher-algo=aes256,compress-algo=0'), 'base64'),
        revoked_at = null,
        updated_at = now()
    where p.id = v_portal.id
    returning * into v_portal;
  else
    update public.travian_player_portals p
    set display_name = v_name, updated_at = now()
    where p.id = v_portal.id
    returning * into v_portal;
    v_token := extensions.pgp_sym_decrypt(
      decode(v_portal.token_ciphertext, 'base64'),
      v_key
    );
  end if;

  return jsonb_build_object(
    'player_portal_id', v_portal.id,
    'display_name', v_portal.display_name,
    'token', v_token,
    'revoked_at', v_portal.revoked_at
  );
end;
$function$;

create or replace function pwp_private.owner_get_or_create_travian_player_portal(
  p_roster_player_id text,
  p_display_name text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_owner_id uuid := auth.uid();
begin
  if v_owner_id is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;
  return pwp_private.ensure_travian_player_portal(v_owner_id, p_roster_player_id, p_display_name);
end;
$function$;

create or replace function pwp_private.owner_get_travian_player_portal_link(
  p_player_portal_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_owner_id uuid := auth.uid();
  v_portal public.travian_player_portals%rowtype;
  v_key text;
  v_token text;
begin
  if v_owner_id is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;
  select * into v_portal
  from public.travian_player_portals p
  where p.id = p_player_portal_id
    and p.owner_user_id = v_owner_id
    and p.revoked_at is null;
  if not found then
    raise exception 'PLAYER_PORTAL_NOT_FOUND_OR_REVOKED' using errcode = '42501';
  end if;
  select s.decrypted_secret into v_key
  from vault.decrypted_secrets s
  where s.name = 'travian_ops_private_link_encryption_key'
  order by s.created_at desc limit 1;
  if coalesce(v_key, '') = '' then raise exception 'PLAYER_PORTAL_ENCRYPTION_KEY_UNAVAILABLE'; end if;
  v_token := extensions.pgp_sym_decrypt(decode(v_portal.token_ciphertext, 'base64'), v_key);
  return jsonb_build_object('player_portal_id', v_portal.id, 'display_name', v_portal.display_name, 'token', v_token);
end;
$function$;

create or replace function pwp_private.owner_revoke_travian_player_portal(
  p_player_portal_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_owner_id uuid := auth.uid();
  v_revoked_at timestamptz;
begin
  if v_owner_id is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;
  update public.travian_player_portals p
  set revoked_at = coalesce(p.revoked_at, now()),
      token_ciphertext = null,
      updated_at = now()
  where p.id = p_player_portal_id
    and p.owner_user_id = v_owner_id
  returning p.revoked_at into v_revoked_at;
  if v_revoked_at is null then
    raise exception 'PLAYER_PORTAL_NOT_FOUND' using errcode = '42501';
  end if;
  return jsonb_build_object('player_portal_id', p_player_portal_id, 'revoked_at', v_revoked_at);
end;
$function$;

create or replace function pwp_private.add_travian_operation_player(
  p_operation_id uuid,
  p_roster_player_id text,
  p_display_name text,
  p_profile jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_owner_id uuid := auth.uid();
  v_name text := btrim(coalesce(p_display_name, ''));
  v_portal jsonb;
  v_portal_id uuid;
  v_participant_id uuid;
  v_existing_portal_id uuid;
  v_created jsonb;
  v_villages jsonb := coalesce(p_profile->'villages', '[]'::jsonb);
begin
  if v_owner_id is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501';
  end if;
  if char_length(v_name) not between 1 and 80 then
    raise exception 'INVALID_PLAYER_NAME' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.travian_operations o
    where o.id = p_operation_id and o.owner_user_id = v_owner_id and o.status <> 'closed'
  ) then
    raise exception 'OPERATION_NOT_FOUND_OR_FORBIDDEN' using errcode = '42501';
  end if;
  if p_profile is not null and (
    jsonb_typeof(p_profile) <> 'object'
    or jsonb_typeof(v_villages) is distinct from 'array'
    or jsonb_array_length(v_villages) > 20
    or octet_length(p_profile::text) > 262144
  ) then
    raise exception 'INVALID_PREFILLED_VILLAGES' using errcode = '22023';
  end if;

  v_portal := pwp_private.ensure_travian_player_portal(v_owner_id, p_roster_player_id, v_name);
  v_portal_id := (v_portal->>'player_portal_id')::uuid;

  select p.id, p.owner_player_portal_id
    into v_participant_id, v_existing_portal_id
  from public.travian_operation_participants p
  where p.operation_id = p_operation_id
    and lower(p.display_name) = lower(v_name)
    and p.revoked_at is null
  order by p.created_at
  limit 1
  for update;

  if v_participant_id is not null then
    if v_existing_portal_id is not null and v_existing_portal_id <> v_portal_id then
      raise exception 'PLAYER_ALREADY_LINKED_TO_ANOTHER_PORTAL_IN_OPERATION' using errcode = '23505';
    end if;
    update public.travian_operation_participants p
    set owner_player_portal_id = v_portal_id,
        profile_payload = case
          when p.report_updated_at is null and jsonb_array_length(v_villages) > 0 then
            jsonb_build_object('villages', v_villages)
          else p.profile_payload
        end,
        updated_at = now()
    where p.id = v_participant_id;
  else
    if jsonb_array_length(v_villages) > 0 then
      v_created := public.add_travian_operation_participant_with_profile(
        p_operation_id, v_name, p_profile
      );
    else
      v_created := public.add_travian_operation_participant(p_operation_id, v_name);
    end if;
    v_participant_id := (v_created->>'participant_id')::uuid;
    update public.travian_operation_participants p
    set owner_player_portal_id = v_portal_id, updated_at = now()
    where p.id = v_participant_id;
  end if;

  -- Attach same-name historical assignments to the permanent identity where unambiguous.
  update public.travian_operation_participants p
  set owner_player_portal_id = v_portal_id, updated_at = now()
  from public.travian_operations o
  where o.id = p.operation_id
    and o.owner_user_id = v_owner_id
    and p.operation_id <> p_operation_id
    and p.owner_player_portal_id is null
    and p.revoked_at is null
    and lower(p.display_name) = lower(v_name)
    and not exists (
      select 1 from public.travian_operation_participants already_linked
      where already_linked.operation_id = p.operation_id
        and already_linked.owner_player_portal_id = v_portal_id
        and already_linked.revoked_at is null
    );

  update public.travian_operations set updated_at = now() where id = p_operation_id;

  return jsonb_build_object(
    'participant_id', v_participant_id,
    'display_name', v_name,
    'player_portal_id', v_portal_id,
    'player_token', v_portal->>'token'
  );
end;
$function$;

create or replace function pwp_private.get_travian_player_portal(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_token text := lower(btrim(coalesce(p_token, '')));
  v_portal public.travian_player_portals%rowtype;
  v_operations jsonb;
begin
  if v_token !~ '^[0-9a-f]{64}$' then
    raise exception 'INVALID_OR_REVOKED_PLAYER_PORTAL' using errcode = '42501';
  end if;
  select * into v_portal
  from public.travian_player_portals p
  where p.token_hash = public.travian_ops_token_hash(v_token)
    and p.revoked_at is null;
  if not found then
    raise exception 'INVALID_OR_REVOKED_PLAYER_PORTAL' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'participant_id', p.id,
      'operation_id', o.id,
      'operation_name', o.operation_name,
      'server_label', o.server_label,
      'world_speed', o.world_speed,
      'map_size', o.map_size,
      'server_timezone', o.server_timezone,
      'status', o.status,
      'created_at', o.created_at,
      'updated_at', o.updated_at,
      'profile_payload', p.profile_payload,
      'army_payload', p.army_payload,
      'plan_payload', p.plan_payload,
      'report_updated_at', p.report_updated_at,
      'plan_updated_at', p.plan_updated_at,
      'report_edit_status', p.report_edit_status,
      'report_edit_requested_at', p.report_edit_requested_at,
      'report_edit_reviewed_at', p.report_edit_reviewed_at
    ) order by o.created_at desc
  ), '[]'::jsonb)
  into v_operations
  from public.travian_operation_participants p
  join public.travian_operations o on o.id = p.operation_id
  where p.owner_player_portal_id = v_portal.id
    and p.revoked_at is null;

  return jsonb_build_object(
    'player', jsonb_build_object(
      'player_portal_id', v_portal.id,
      'display_name', v_portal.display_name
    ),
    'operations', v_operations
  );
end;
$function$;

create or replace function pwp_private.submit_travian_player_portal_report(
  p_token text,
  p_participant_id uuid,
  p_profile jsonb,
  p_army jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_token text := lower(btrim(coalesce(p_token, '')));
  v_portal_id uuid;
  v_part public.travian_operation_participants%rowtype;
  v_updated_at timestamptz := now();
begin
  if v_token !~ '^[0-9a-f]{64}$' then
    raise exception 'INVALID_OR_REVOKED_PLAYER_PORTAL' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_profile, '{}'::jsonb)) <> 'object'
     or jsonb_typeof(coalesce(p_army, '{}'::jsonb)) <> 'object' then
    raise exception 'INVALID_REPORT_PAYLOAD' using errcode = '22023';
  end if;
  if octet_length(coalesce(p_profile, '{}'::jsonb)::text)
     + octet_length(coalesce(p_army, '{}'::jsonb)::text) > 2097152 then
    raise exception 'REPORT_TOO_LARGE' using errcode = '22023';
  end if;

  select p.id into v_portal_id
  from public.travian_player_portals p
  where p.token_hash = public.travian_ops_token_hash(v_token)
    and p.revoked_at is null;
  if v_portal_id is null then
    raise exception 'INVALID_OR_REVOKED_PLAYER_PORTAL' using errcode = '42501';
  end if;

  select p.* into v_part
  from public.travian_operation_participants p
  join public.travian_operations o on o.id = p.operation_id
  where p.id = p_participant_id
    and p.owner_player_portal_id = v_portal_id
    and p.revoked_at is null
    and o.status <> 'closed'
  for update of p;
  if not found then
    raise exception 'PLAYER_OPERATION_NOT_FOUND_OR_CLOSED' using errcode = '42501';
  end if;
  if v_part.report_updated_at is not null and v_part.report_edit_status <> 'approved' then
    raise exception 'REPORT_EDIT_APPROVAL_REQUIRED' using errcode = '42501';
  end if;

  update public.travian_operation_participants
  set profile_payload = coalesce(p_profile, '{}'::jsonb),
      army_payload = coalesce(p_army, '{}'::jsonb),
      report_updated_at = v_updated_at,
      report_edit_status = 'none',
      report_edit_requested_at = null,
      report_edit_reviewed_at = null,
      updated_at = v_updated_at
  where id = v_part.id;

  update public.travian_operations set updated_at = v_updated_at where id = v_part.operation_id;
  return jsonb_build_object(
    'saved', true,
    'participant_id', v_part.id,
    'updated_at', v_updated_at,
    'report_edit_status', 'none'
  );
end;
$function$;

create or replace function pwp_private.request_travian_player_portal_report_edit(
  p_token text,
  p_participant_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_token text := lower(btrim(coalesce(p_token, '')));
  v_portal_id uuid;
  v_part public.travian_operation_participants%rowtype;
  v_requested_at timestamptz := now();
begin
  if v_token !~ '^[0-9a-f]{64}$' then
    raise exception 'INVALID_OR_REVOKED_PLAYER_PORTAL' using errcode = '42501';
  end if;
  select p.id into v_portal_id
  from public.travian_player_portals p
  where p.token_hash = public.travian_ops_token_hash(v_token)
    and p.revoked_at is null;
  if v_portal_id is null then
    raise exception 'INVALID_OR_REVOKED_PLAYER_PORTAL' using errcode = '42501';
  end if;

  select p.* into v_part
  from public.travian_operation_participants p
  join public.travian_operations o on o.id = p.operation_id
  where p.id = p_participant_id
    and p.owner_player_portal_id = v_portal_id
    and p.revoked_at is null
    and o.status <> 'closed'
  for update of p;
  if not found then
    raise exception 'PLAYER_OPERATION_NOT_FOUND_OR_CLOSED' using errcode = '42501';
  end if;
  if v_part.report_updated_at is null then
    raise exception 'REPORT_NOT_SUBMITTED' using errcode = '22023';
  end if;
  if v_part.report_edit_status = 'pending' then
    raise exception 'REPORT_EDIT_ALREADY_PENDING' using errcode = '22023';
  end if;
  if v_part.report_edit_status = 'approved' then
    raise exception 'REPORT_EDIT_ALREADY_APPROVED' using errcode = '22023';
  end if;

  update public.travian_operation_participants
  set report_edit_status = 'pending',
      report_edit_requested_at = v_requested_at,
      report_edit_reviewed_at = null,
      updated_at = v_requested_at
  where id = v_part.id;
  update public.travian_operations set updated_at = v_requested_at where id = v_part.operation_id;
  return jsonb_build_object('requested', true, 'status', 'pending', 'requested_at', v_requested_at);
end;
$function$;

-- Public RPC wrappers are SECURITY INVOKER; privileged table access stays in the unexposed pwp_private schema.
create or replace function public.owner_get_or_create_travian_player_portal(p_roster_player_id text, p_display_name text)
returns jsonb language sql set search_path to ''
as $function$ select pwp_private.owner_get_or_create_travian_player_portal(p_roster_player_id, p_display_name); $function$;

create or replace function public.owner_get_travian_player_portal_link(p_player_portal_id uuid)
returns jsonb language sql set search_path to ''
as $function$ select pwp_private.owner_get_travian_player_portal_link(p_player_portal_id); $function$;

create or replace function public.owner_revoke_travian_player_portal(p_player_portal_id uuid)
returns jsonb language sql set search_path to ''
as $function$ select pwp_private.owner_revoke_travian_player_portal(p_player_portal_id); $function$;

create or replace function public.add_travian_operation_player(p_operation_id uuid, p_roster_player_id text, p_display_name text, p_profile jsonb default '{}'::jsonb)
returns jsonb language sql set search_path to ''
as $function$ select pwp_private.add_travian_operation_player(p_operation_id, p_roster_player_id, p_display_name, p_profile); $function$;

create or replace function public.get_travian_player_portal(p_token text)
returns jsonb language sql stable set search_path to ''
as $function$ select pwp_private.get_travian_player_portal(p_token); $function$;

create or replace function public.submit_travian_player_portal_report(p_token text, p_participant_id uuid, p_profile jsonb, p_army jsonb)
returns jsonb language sql set search_path to ''
as $function$ select pwp_private.submit_travian_player_portal_report(p_token, p_participant_id, p_profile, p_army); $function$;

create or replace function public.request_travian_player_portal_report_edit(p_token text, p_participant_id uuid)
returns jsonb language sql set search_path to ''
as $function$ select pwp_private.request_travian_player_portal_report_edit(p_token, p_participant_id); $function$;

create or replace function public.get_travian_operation_dashboard(p_operation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_user uuid := auth.uid();
  v_op public.travian_operations%rowtype;
  v_people jsonb;
begin
  if v_user is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode = '42501'; end if;
  select * into v_op
  from public.travian_operations
  where id = p_operation_id and owner_user_id = v_user;
  if not found then raise exception 'OPERATION_NOT_FOUND_OR_FORBIDDEN' using errcode = '42501'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'participant_id', p.id,
    'owner_player_portal_id', p.owner_player_portal_id,
    'display_name', p.display_name,
    'profile_payload', p.profile_payload,
    'army_payload', p.army_payload,
    'plan_payload', p.plan_payload,
    'report_updated_at', p.report_updated_at,
    'plan_updated_at', p.plan_updated_at,
    'report_edit_status', p.report_edit_status,
    'report_edit_requested_at', p.report_edit_requested_at,
    'report_edit_reviewed_at', p.report_edit_reviewed_at,
    'revoked', p.revoked_at is not null
  ) order by p.created_at), '[]'::jsonb)
  into v_people
  from public.travian_operation_participants p
  where p.operation_id = p_operation_id;

  return jsonb_build_object(
    'operation', jsonb_build_object(
      'id', v_op.id,
      'operation_name', v_op.operation_name,
      'server_label', v_op.server_label,
      'world_speed', v_op.world_speed,
      'map_size', v_op.map_size,
      'server_timezone', v_op.server_timezone,
      'status', v_op.status,
      'updated_at', v_op.updated_at
    ),
    'planning_payload', coalesce(v_op.planning_payload, '{"schemaVersion":1,"tasks":[]}'::jsonb),
    'participants', v_people
  );
end;
$function$;

revoke all on function pwp_private.ensure_travian_player_portal(uuid, text, text) from public, anon, authenticated;
revoke all on function pwp_private.owner_get_or_create_travian_player_portal(text, text) from public, anon, authenticated;
revoke all on function pwp_private.owner_get_travian_player_portal_link(uuid) from public, anon, authenticated;
revoke all on function pwp_private.owner_revoke_travian_player_portal(uuid) from public, anon, authenticated;
revoke all on function pwp_private.add_travian_operation_player(uuid, text, text, jsonb) from public, anon, authenticated;
revoke all on function pwp_private.get_travian_player_portal(text) from public, anon, authenticated;
revoke all on function pwp_private.submit_travian_player_portal_report(text, uuid, jsonb, jsonb) from public, anon, authenticated;
revoke all on function pwp_private.request_travian_player_portal_report_edit(text, uuid) from public, anon, authenticated;
grant execute on function pwp_private.owner_get_or_create_travian_player_portal(text, text) to authenticated;
grant execute on function pwp_private.owner_get_travian_player_portal_link(uuid) to authenticated;
grant execute on function pwp_private.owner_revoke_travian_player_portal(uuid) to authenticated;
grant execute on function pwp_private.add_travian_operation_player(uuid, text, text, jsonb) to authenticated;
grant execute on function pwp_private.get_travian_player_portal(text) to anon, authenticated;
grant execute on function pwp_private.submit_travian_player_portal_report(text, uuid, jsonb, jsonb) to anon, authenticated;
grant execute on function pwp_private.request_travian_player_portal_report_edit(text, uuid) to anon, authenticated;

revoke all on function public.owner_get_or_create_travian_player_portal(text, text) from public, anon, authenticated;
revoke all on function public.owner_get_travian_player_portal_link(uuid) from public, anon, authenticated;
revoke all on function public.owner_revoke_travian_player_portal(uuid) from public, anon, authenticated;
revoke all on function public.add_travian_operation_player(uuid, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.get_travian_player_portal(text) from public, anon, authenticated;
revoke all on function public.submit_travian_player_portal_report(text, uuid, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.request_travian_player_portal_report_edit(text, uuid) from public, anon, authenticated;
grant execute on function public.owner_get_or_create_travian_player_portal(text, text) to authenticated;
grant execute on function public.owner_get_travian_player_portal_link(uuid) to authenticated;
grant execute on function public.owner_revoke_travian_player_portal(uuid) to authenticated;
grant execute on function public.add_travian_operation_player(uuid, text, text, jsonb) to authenticated;
grant execute on function public.get_travian_player_portal(text) to anon, authenticated;
grant execute on function public.submit_travian_player_portal_report(text, uuid, jsonb, jsonb) to anon, authenticated;
grant execute on function public.request_travian_player_portal_report_edit(text, uuid) to anon, authenticated;
revoke all on function public.get_travian_operation_dashboard(uuid) from public, anon, authenticated;
grant execute on function public.get_travian_operation_dashboard(uuid) to authenticated;
