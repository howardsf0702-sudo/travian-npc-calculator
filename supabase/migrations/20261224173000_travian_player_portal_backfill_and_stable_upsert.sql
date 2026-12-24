-- V704 follow-up: link historical assignments at portal creation and upsert by stable portal ID.
-- This keeps operation records attached when a Travian player changes their display name.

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

  -- Existing reports are linked by owner + exact display name once, without
  -- touching revoked assignments or overwriting another fixed portal mapping.
  update public.travian_operation_participants p
  set owner_player_portal_id = v_portal.id,
      updated_at = now()
  from public.travian_operations o
  where o.id = p.operation_id
    and o.owner_user_id = p_owner_user_id
    and p.owner_player_portal_id is null
    and p.revoked_at is null
    and lower(btrim(p.display_name)) = lower(v_name)
    and not exists (
      select 1
      from public.travian_operation_participants already_linked
      where already_linked.operation_id = p.operation_id
        and already_linked.owner_player_portal_id = v_portal.id
        and already_linked.revoked_at is null
    );

  -- Keep the display name consistent on already-linked, non-revoked operation rows.
  update public.travian_operation_participants p
  set display_name = v_name,
      updated_at = now()
  from public.travian_operations o
  where o.id = p.operation_id
    and o.owner_user_id = p_owner_user_id
    and p.owner_player_portal_id = v_portal.id
    and p.revoked_at is null
    and p.display_name is distinct from v_name;

  return jsonb_build_object(
    'player_portal_id', v_portal.id,
    'display_name', v_portal.display_name,
    'token', v_token,
    'revoked_at', v_portal.revoked_at
  );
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

  -- Prefer the stable portal ID. Fall back to an unlinked legacy row with the
  -- same display name for this owner and operation.
  select p.id, p.owner_player_portal_id
    into v_participant_id, v_existing_portal_id
  from public.travian_operation_participants p
  where p.operation_id = p_operation_id
    and p.revoked_at is null
    and (
      p.owner_player_portal_id = v_portal_id
      or (p.owner_player_portal_id is null and lower(btrim(p.display_name)) = lower(v_name))
    )
  order by case when p.owner_player_portal_id = v_portal_id then 0 else 1 end, p.created_at
  limit 1
  for update;

  if v_participant_id is null and exists (
    select 1 from public.travian_operation_participants p
    where p.operation_id = p_operation_id
      and p.revoked_at is null
      and lower(btrim(p.display_name)) = lower(v_name)
      and p.owner_player_portal_id is not null
      and p.owner_player_portal_id <> v_portal_id
  ) then
    raise exception 'PLAYER_ALREADY_LINKED_TO_ANOTHER_PORTAL_IN_OPERATION' using errcode = '23505';
  end if;

  if v_participant_id is not null then
    if v_existing_portal_id is not null and v_existing_portal_id <> v_portal_id then
      raise exception 'PLAYER_ALREADY_LINKED_TO_ANOTHER_PORTAL_IN_OPERATION' using errcode = '23505';
    end if;
    update public.travian_operation_participants p
    set owner_player_portal_id = v_portal_id,
        display_name = v_name,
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

  update public.travian_operations set updated_at = now() where id = p_operation_id;

  return jsonb_build_object(
    'participant_id', v_participant_id,
    'display_name', v_name,
    'player_portal_id', v_portal_id,
    'player_token', v_portal->>'token'
  );
end;
$function$;
