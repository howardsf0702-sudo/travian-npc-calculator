-- V605 Alliance Operations: owner-only rotation for participant private links.
-- Only a SHA-256 token hash is stored in the participant table. The raw bearer token
-- is returned once to the authenticated operation owner and kept in that owner's browser.

create or replace function public.rotate_travian_operation_participant_token(p_participant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=public,extensions
as $$
declare
  v_user uuid := auth.uid();
  v_token text;
  v_part public.travian_operation_participants%rowtype;
begin
  if v_user is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501';
  end if;

  select p.*
  into v_part
  from public.travian_operation_participants p
  join public.travian_operations o on o.id=p.operation_id
  where p.id=p_participant_id
    and o.owner_user_id=v_user
    and o.status<>'closed'
    and p.revoked_at is null
  for update of p;

  if not found then
    raise exception 'PARTICIPANT_NOT_FOUND_OR_FORBIDDEN' using errcode='42501';
  end if;

  v_token := encode(extensions.gen_random_bytes(32),'hex');

  update public.travian_operation_participants
  set token_hash=public.travian_ops_token_hash(v_token),
      updated_at=now()
  where id=v_part.id;

  update public.travian_operations
  set updated_at=now()
  where id=v_part.operation_id;

  return jsonb_build_object(
    'participant_id',v_part.id,
    'display_name',v_part.display_name,
    'token',v_token
  );
end;
$$;

revoke all on function public.rotate_travian_operation_participant_token(uuid) from public,anon,authenticated;
grant execute on function public.rotate_travian_operation_participant_token(uuid) to authenticated;
