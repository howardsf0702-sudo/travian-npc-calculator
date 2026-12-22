-- Revoking a Planner must also revoke every Participant capability in its workspace.

create or replace function pwp_private.owner_revoke_planner(p_planner_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid := pwp_private.require_owner();
  v_revoked_at timestamptz;
  v_participant_count integer := 0;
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

  update pwp.operation_participants participant
  set revoked_at = coalesce(participant.revoked_at, v_revoked_at),
      token_ciphertext = null,
      updated_at = now()
  from pwp.operations operation
  where operation.id = participant.operation_id
    and operation.planner_id = p_planner_id;

  get diagnostics v_participant_count = row_count;

  return jsonb_build_object(
    'id', p_planner_id,
    'revoked_at', v_revoked_at,
    'participants_revoked', v_participant_count
  );
end;
$$;

create or replace function pwp_private.require_participant(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  v_participant_id uuid;
  v_token text := lower(btrim(coalesce(p_token, '')));
begin
  if v_token !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid Participant private URL';
  end if;

  select participant.id into v_participant_id
  from pwp.operation_participants participant
  join pwp.operations operation
    on operation.id = participant.operation_id
  join pwp.planners planner
    on planner.id = operation.planner_id
  where participant.token_hash = pwp_private.token_hash(v_token)
    and participant.revoked_at is null
    and planner.revoked_at is null
  limit 1;

  if v_participant_id is null then
    raise exception 'Participant private URL is invalid or revoked';
  end if;
  return v_participant_id;
end;
$$;
