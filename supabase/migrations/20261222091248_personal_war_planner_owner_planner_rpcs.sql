-- PWP Owner/Planner RPC migration. Original function definitions captured after successful apply.
alter table pwp.planners alter column token_ciphertext drop not null;
alter table pwp.operation_participants alter column token_ciphertext drop not null;
create schema if not exists pwp_private authorization postgres;
revoke all on schema pwp_private from public;
grant usage on schema pwp_private to anon, authenticated;

CREATE OR REPLACE FUNCTION pwp_private.token_hash(p_token text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select encode(extensions.digest(lower(btrim(p_token)), 'sha256'), 'hex');
$function$


CREATE OR REPLACE FUNCTION pwp_private.encryption_key()
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_key text;
begin
  select s.decrypted_secret
    into v_key
  from vault.decrypted_secrets s
  where s.name = 'pwp_access_token_encryption_key'
  limit 1;

  if v_key is null then
    raise exception 'Personal War Planner encryption key is unavailable';
  end if;
  return v_key;
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.encrypt_token(p_token text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  return encode(
    extensions.pgp_sym_encrypt(p_token, pwp_private.encryption_key(), 'cipher-algo=aes256'),
    'base64'
  );
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.decrypt_token(p_ciphertext text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_ciphertext is null or p_ciphertext = '' then
    return null;
  end if;
  return extensions.pgp_sym_decrypt(
    decode(p_ciphertext, 'base64'),
    pwp_private.encryption_key()
  );
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.require_owner()
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null or not exists (
    select 1 from pwp.system_owners o where o.owner_user_id = v_user_id
  ) then
    raise exception 'Owner access required';
  end if;
  return v_user_id;
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.require_planner(p_token text)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_planner_id uuid;
  v_token text := lower(btrim(coalesce(p_token, '')));
begin
  if v_token !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid Planner private URL';
  end if;

  select p.id
    into v_planner_id
  from pwp.planners p
  where p.token_hash = pwp_private.token_hash(v_token)
    and p.revoked_at is null
  limit 1;

  if v_planner_id is null then
    raise exception 'Planner private URL is invalid or revoked';
  end if;
  return v_planner_id;
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.owner_create_planner(p_display_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner_id uuid := pwp_private.require_owner();
  v_name text := btrim(coalesce(p_display_name, ''));
  v_token text;
  v_id uuid;
  v_created_at timestamptz;
begin
  if char_length(v_name) < 1 or char_length(v_name) > 80 then
    raise exception 'Planner name must contain 1 to 80 characters';
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  insert into pwp.planners (
    owner_user_id, display_name, token_hash, token_ciphertext
  )
  values (
    v_owner_id, v_name, pwp_private.token_hash(v_token), pwp_private.encrypt_token(v_token)
  )
  returning id, created_at into v_id, v_created_at;

  return jsonb_build_object(
    'id', v_id,
    'display_name', v_name,
    'token', v_token,
    'created_at', v_created_at
  );
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.owner_list_planners()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner_id uuid := pwp_private.require_owner();
  v_key text := pwp_private.encryption_key();
  v_result jsonb;
begin
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'display_name', p.display_name,
        'token', case when p.revoked_at is null
          then extensions.pgp_sym_decrypt(decode(p.token_ciphertext, 'base64'), v_key)
          else null end,
        'revoked_at', p.revoked_at,
        'created_at', p.created_at,
        'updated_at', p.updated_at,
        'operation_count', (
          select count(*)::integer from pwp.operations o where o.planner_id = p.id
        )
      ) order by p.created_at desc
    ),
    '[]'::jsonb
  )
  into v_result
  from pwp.planners p
  where p.owner_user_id = v_owner_id;

  return v_result;
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.owner_revoke_planner(p_planner_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner_id uuid := pwp_private.require_owner();
  v_revoked_at timestamptz;
begin
  update pwp.planners p
  set revoked_at = coalesce(p.revoked_at, now()),
      token_ciphertext = null,
      updated_at = now()
  where p.id = p_planner_id
    and p.owner_user_id = v_owner_id
  returning p.revoked_at into v_revoked_at;

  if v_revoked_at is null then
    raise exception 'Planner not found or not owned by this Owner';
  end if;

  return jsonb_build_object('id', p_planner_id, 'revoked_at', v_revoked_at);
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.planner_dashboard(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_planner pwp.planners%rowtype;
  v_operations jsonb;
  v_saved_targets jsonb;
begin
  select * into v_planner from pwp.planners p where p.id = v_planner_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', o.id,
      'operation_name', o.operation_name,
      'server_label', o.server_label,
      'world_speed', o.world_speed,
      'map_size', o.map_size,
      'server_timezone', o.server_timezone,
      'status', o.status,
      'target_arrival_at', o.target_arrival_at,
      'created_at', o.created_at,
      'updated_at', o.updated_at,
      'target_count', (select count(*)::integer from pwp.operation_targets t where t.operation_id = o.id),
      'participant_count', (select count(*)::integer from pwp.operation_participants p where p.operation_id = o.id and p.revoked_at is null)
    ) order by o.updated_at desc
  ), '[]'::jsonb)
  into v_operations
  from pwp.operations o
  where o.planner_id = v_planner_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', s.id,
      'label', s.label,
      'player_name', s.player_name,
      'village_name', s.village_name,
      'x', s.x,
      'y', s.y,
      'population', s.population,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) order by s.updated_at desc
  ), '[]'::jsonb)
  into v_saved_targets
  from pwp.saved_targets s
  where s.planner_id = v_planner_id;

  return jsonb_build_object(
    'planner', jsonb_build_object('id', v_planner.id, 'display_name', v_planner.display_name),
    'operations', v_operations,
    'saved_targets', v_saved_targets
  );
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.planner_create_operation(p_token text, p_operation_name text, p_server_label text DEFAULT ''::text, p_world_speed numeric DEFAULT 1, p_map_size integer DEFAULT 401, p_server_timezone text DEFAULT 'UTC'::text, p_target_arrival_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_name text := btrim(coalesce(p_operation_name, ''));
  v_timezone text := btrim(coalesce(p_server_timezone, 'UTC'));
  v_row pwp.operations%rowtype;
begin
  if char_length(v_name) < 1 or char_length(v_name) > 100 then
    raise exception 'Operation name must contain 1 to 100 characters';
  end if;
  if p_world_speed is null or p_world_speed <= 0 or p_world_speed > 100 then
    raise exception 'World speed must be greater than 0 and at most 100';
  end if;
  if p_map_size not in (401, 801) then
    raise exception 'Map size must be 401 or 801';
  end if;
  if not exists (select 1 from pg_timezone_names z where z.name = v_timezone) then
    raise exception 'Unknown server time zone';
  end if;

  insert into pwp.operations (
    planner_id, operation_name, server_label, world_speed, map_size,
    server_timezone, target_arrival_at
  )
  values (
    v_planner_id, v_name, coalesce(p_server_label, ''), p_world_speed, p_map_size,
    v_timezone, p_target_arrival_at
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'operation_name', v_row.operation_name,
    'server_label', v_row.server_label,
    'world_speed', v_row.world_speed,
    'map_size', v_row.map_size,
    'server_timezone', v_row.server_timezone,
    'status', v_row.status,
    'target_arrival_at', v_row.target_arrival_at,
    'created_at', v_row.created_at
  );
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.planner_create_saved_target(p_token text, p_target jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_row pwp.saved_targets%rowtype;
begin
  if p_target is null or jsonb_typeof(p_target) <> 'object' then
    raise exception 'Target payload must be a JSON object';
  end if;

  insert into pwp.saved_targets (
    planner_id, label, player_name, village_name, x, y, population, source_payload
  )
  values (
    v_planner_id,
    btrim(coalesce(p_target->>'label', p_target->>'village_name', '')),
    coalesce(p_target->>'player_name', ''),
    coalesce(p_target->>'village_name', ''),
    (p_target->>'x')::integer,
    (p_target->>'y')::integer,
    nullif(p_target->>'population', '')::integer,
    coalesce(p_target->'source_payload', '{}'::jsonb)
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'label', v_row.label,
    'player_name', v_row.player_name,
    'village_name', v_row.village_name,
    'x', v_row.x,
    'y', v_row.y,
    'population', v_row.population
  );
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.planner_add_operation_target(p_token text, p_operation_id uuid, p_target jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_saved_target_id uuid := nullif(p_target->>'saved_target_id', '')::uuid;
  v_row pwp.operation_targets%rowtype;
  v_source_type text := coalesce(nullif(p_target->>'source_type', ''), 'manual');
begin
  if not exists (
    select 1 from pwp.operations o
    where o.id = p_operation_id and o.planner_id = v_planner_id
  ) then
    raise exception 'Operation not found in this Planner workspace';
  end if;

  if v_saved_target_id is not null and not exists (
    select 1 from pwp.saved_targets s
    where s.id = v_saved_target_id and s.planner_id = v_planner_id
  ) then
    raise exception 'Saved Target does not belong to this Planner';
  end if;

  if p_target is null or jsonb_typeof(p_target) <> 'object' then
    raise exception 'Target payload must be a JSON object';
  end if;
  if v_source_type not in ('travian_paste', 'manual', 'saved_target') then
    raise exception 'Unsupported target source type';
  end if;

  insert into pwp.operation_targets (
    operation_id, saved_target_id, display_order, label, player_name,
    village_name, x, y, population, source_type, source_payload
  )
  values (
    p_operation_id,
    v_saved_target_id,
    coalesce(nullif(p_target->>'display_order', '')::integer, 0),
    coalesce(p_target->>'label', ''),
    coalesce(p_target->>'player_name', ''),
    coalesce(p_target->>'village_name', ''),
    (p_target->>'x')::integer,
    (p_target->>'y')::integer,
    nullif(p_target->>'population', '')::integer,
    v_source_type,
    coalesce(p_target->'source_payload', '{}'::jsonb)
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'operation_id', v_row.operation_id,
    'saved_target_id', v_row.saved_target_id,
    'display_order', v_row.display_order,
    'label', v_row.label,
    'player_name', v_row.player_name,
    'village_name', v_row.village_name,
    'x', v_row.x,
    'y', v_row.y,
    'population', v_row.population,
    'source_type', v_row.source_type
  );
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.planner_create_participant(p_token text, p_operation_id uuid, p_display_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_name text := btrim(coalesce(p_display_name, ''));
  v_token text;
  v_row pwp.operation_participants%rowtype;
begin
  if char_length(v_name) < 1 or char_length(v_name) > 80 then
    raise exception 'Participant name must contain 1 to 80 characters';
  end if;
  if not exists (
    select 1 from pwp.operations o where o.id = p_operation_id and o.planner_id = v_planner_id
  ) then
    raise exception 'Operation not found in this Planner workspace';
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  insert into pwp.operation_participants (
    operation_id, display_name, token_hash, token_ciphertext
  )
  values (
    p_operation_id, v_name, pwp_private.token_hash(v_token), pwp_private.encrypt_token(v_token)
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'operation_id', v_row.operation_id,
    'display_name', v_row.display_name,
    'token', v_token,
    'created_at', v_row.created_at
  );
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.planner_get_operation(p_token text, p_operation_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_operation pwp.operations%rowtype;
  v_targets jsonb;
  v_participants jsonb;
  v_tasks jsonb;
  v_key text := pwp_private.encryption_key();
begin
  select * into v_operation
  from pwp.operations o
  where o.id = p_operation_id and o.planner_id = v_planner_id;

  if v_operation.id is null then
    raise exception 'Operation not found in this Planner workspace';
  end if;

  select coalesce(jsonb_agg(to_jsonb(t) - 'source_payload' order by t.display_order, t.created_at), '[]'::jsonb)
    into v_targets
  from pwp.operation_targets t
  where t.operation_id = p_operation_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'display_name', p.display_name,
      'token', case when p.revoked_at is null
        then extensions.pgp_sym_decrypt(decode(p.token_ciphertext, 'base64'), v_key)
        else null end,
      'profile_payload', p.profile_payload,
      'army_payload', p.army_payload,
      'army_updated_at', p.army_updated_at,
      'revoked_at', p.revoked_at,
      'created_at', p.created_at
    ) order by p.created_at
  ), '[]'::jsonb)
    into v_participants
  from pwp.operation_participants p
  where p.operation_id = p_operation_id;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.task_order, t.created_at), '[]'::jsonb)
    into v_tasks
  from pwp.tasks t
  where t.operation_id = p_operation_id;

  return jsonb_build_object(
    'operation', to_jsonb(v_operation),
    'targets', v_targets,
    'participants', v_participants,
    'tasks', v_tasks
  );
end;
$function$


CREATE OR REPLACE FUNCTION pwp_private.planner_revoke_participant(p_token text, p_participant_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_planner_id uuid := pwp_private.require_planner(p_token);
  v_revoked_at timestamptz;
begin
  update pwp.operation_participants p
  set revoked_at = coalesce(p.revoked_at, now()),
      token_ciphertext = null,
      updated_at = now()
  from pwp.operations o
  where p.id = p_participant_id
    and p.operation_id = o.id
    and o.planner_id = v_planner_id
  returning p.revoked_at into v_revoked_at;

  if v_revoked_at is null then
    raise exception 'Participant not found in this Planner workspace';
  end if;

  return jsonb_build_object('id', p_participant_id, 'revoked_at', v_revoked_at);
end;
$function$


CREATE OR REPLACE FUNCTION public.pwp_planner_create_participant(p_token text, p_operation_id uuid, p_display_name text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.planner_create_participant(p_token, p_operation_id, p_display_name); $function$


CREATE OR REPLACE FUNCTION public.pwp_planner_get_operation(p_token text, p_operation_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.planner_get_operation(p_token, p_operation_id); $function$


CREATE OR REPLACE FUNCTION public.pwp_owner_list_planners()
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.owner_list_planners(); $function$


CREATE OR REPLACE FUNCTION public.pwp_owner_create_planner(p_display_name text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.owner_create_planner(p_display_name); $function$


CREATE OR REPLACE FUNCTION public.pwp_owner_revoke_planner(p_planner_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.owner_revoke_planner(p_planner_id); $function$


CREATE OR REPLACE FUNCTION public.pwp_planner_dashboard(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.planner_dashboard(p_token); $function$


CREATE OR REPLACE FUNCTION public.pwp_planner_create_saved_target(p_token text, p_target jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.planner_create_saved_target(p_token, p_target); $function$


CREATE OR REPLACE FUNCTION public.pwp_planner_revoke_participant(p_token text, p_participant_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.planner_revoke_participant(p_token, p_participant_id); $function$


CREATE OR REPLACE FUNCTION public.pwp_planner_create_operation(p_token text, p_operation_name text, p_server_label text DEFAULT ''::text, p_world_speed numeric DEFAULT 1, p_map_size integer DEFAULT 401, p_server_timezone text DEFAULT 'UTC'::text, p_target_arrival_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.planner_create_operation(
  p_token, p_operation_name, p_server_label, p_world_speed,
  p_map_size, p_server_timezone, p_target_arrival_at
); $function$


CREATE OR REPLACE FUNCTION public.pwp_planner_add_operation_target(p_token text, p_operation_id uuid, p_target jsonb)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select pwp_private.planner_add_operation_target(p_token, p_operation_id, p_target); $function$



revoke all on all functions in schema pwp_private from public, anon, authenticated;
grant execute on function pwp_private.owner_list_planners() to authenticated;
grant execute on function pwp_private.owner_create_planner(text) to authenticated;
grant execute on function pwp_private.owner_revoke_planner(uuid) to authenticated;
grant execute on function pwp_private.planner_dashboard(text) to anon, authenticated;
grant execute on function pwp_private.planner_create_operation(text,text,text,numeric,integer,text,timestamptz) to anon, authenticated;
grant execute on function pwp_private.planner_create_saved_target(text,jsonb) to anon, authenticated;
grant execute on function pwp_private.planner_add_operation_target(text,uuid,jsonb) to anon, authenticated;
grant execute on function pwp_private.planner_create_participant(text,uuid,text) to anon, authenticated;
grant execute on function pwp_private.planner_get_operation(text,uuid) to anon, authenticated;
grant execute on function pwp_private.planner_revoke_participant(text,uuid) to anon, authenticated;

revoke all on function public.pwp_owner_list_planners() from public,anon,authenticated;
revoke all on function public.pwp_owner_create_planner(text) from public,anon,authenticated;
revoke all on function public.pwp_owner_revoke_planner(uuid) from public,anon,authenticated;
revoke all on function public.pwp_planner_dashboard(text) from public,anon,authenticated;
revoke all on function public.pwp_planner_create_operation(text,text,text,numeric,integer,text,timestamptz) from public,anon,authenticated;
revoke all on function public.pwp_planner_create_saved_target(text,jsonb) from public,anon,authenticated;
revoke all on function public.pwp_planner_add_operation_target(text,uuid,jsonb) from public,anon,authenticated;
revoke all on function public.pwp_planner_create_participant(text,uuid,text) from public,anon,authenticated;
revoke all on function public.pwp_planner_get_operation(text,uuid) from public,anon,authenticated;
revoke all on function public.pwp_planner_revoke_participant(text,uuid) from public,anon,authenticated;

grant execute on function public.pwp_owner_list_planners() to authenticated;
grant execute on function public.pwp_owner_create_planner(text) to authenticated;
grant execute on function public.pwp_owner_revoke_planner(uuid) to authenticated;
grant execute on function public.pwp_planner_dashboard(text) to anon,authenticated;
grant execute on function public.pwp_planner_create_operation(text,text,text,numeric,integer,text,timestamptz) to anon,authenticated;
grant execute on function public.pwp_planner_create_saved_target(text,jsonb) to anon,authenticated;
grant execute on function public.pwp_planner_add_operation_target(text,uuid,jsonb) to anon,authenticated;
grant execute on function public.pwp_planner_create_participant(text,uuid,text) to anon,authenticated;
grant execute on function public.pwp_planner_get_operation(text,uuid) to anon,authenticated;
grant execute on function public.pwp_planner_revoke_participant(text,uuid) to anon,authenticated;

