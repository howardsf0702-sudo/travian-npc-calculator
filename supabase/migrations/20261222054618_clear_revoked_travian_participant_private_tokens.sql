-- Remove recoverable token ciphertext whenever an owner revokes a participant link.
-- The token hash remains for the existing verification/revocation model.
create or replace function public.revoke_travian_operation_participant(p_participant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_user uuid := auth.uid();
  v_operation_id uuid;
begin
  if v_user is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501';
  end if;

  update public.travian_operation_participants p
  set
    revoked_at = coalesce(p.revoked_at, now()),
    private_link_token_ciphertext = null,
    updated_at = now()
  from public.travian_operations o
  where p.id = p_participant_id
    and o.id = p.operation_id
    and o.owner_user_id = v_user
  returning p.operation_id into v_operation_id;

  if v_operation_id is null then
    raise exception 'PARTICIPANT_NOT_FOUND_OR_FORBIDDEN' using errcode='42501';
  end if;

  update public.travian_operations
  set updated_at = now()
  where id = v_operation_id;

  return jsonb_build_object(
    'revoked', true,
    'participant_id', p_participant_id
  );
end
$function$;
