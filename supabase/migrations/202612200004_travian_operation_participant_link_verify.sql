-- V606 Alliance Operations: verify and register an existing participant link.
-- The supplied bearer token is compared to the stored hash; no token is rotated or returned.

drop function if exists public.rotate_travian_operation_participant_token(uuid);

create or replace function public.verify_travian_operation_participant_token(
  p_participant_id uuid,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path=public,extensions
as $$
declare
  v_user uuid := auth.uid();
  v_display_name text;
begin
  if v_user is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501';
  end if;

  if p_token is null or p_token !~ '^[0-9a-fA-F]{64}$' then
    raise exception 'INVALID_ORIGINAL_PARTICIPANT_LINK' using errcode='42501';
  end if;

  select p.display_name
  into v_display_name
  from public.travian_operation_participants p
  join public.travian_operations o on o.id=p.operation_id
  where p.id=p_participant_id
    and o.owner_user_id=v_user
    and o.status<>'closed'
    and p.revoked_at is null
    and p.token_hash=public.travian_ops_token_hash(lower(p_token));

  if not found then
    raise exception 'ORIGINAL_LINK_DOES_NOT_MATCH_PARTICIPANT' using errcode='42501';
  end if;

  return jsonb_build_object(
    'verified',true,
    'participant_id',p_participant_id,
    'display_name',v_display_name
  );
end;
$$;

revoke all on function public.verify_travian_operation_participant_token(uuid,text) from public,anon,authenticated;
grant execute on function public.verify_travian_operation_participant_token(uuid,text) to authenticated;
