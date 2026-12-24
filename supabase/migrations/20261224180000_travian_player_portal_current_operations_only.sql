-- V704: fixed player portals are a live mission inbox; closed operations stay in owner records but are not returned to players.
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
      'display_name', p.display_name,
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
    and p.revoked_at is null
    and o.status <> 'closed';

  return jsonb_build_object(
    'player', jsonb_build_object(
      'player_portal_id', v_portal.id,
      'display_name', v_portal.display_name
    ),
    'operations', v_operations
  );
end;
$function$;
