-- V603 Alliance Operations: allow an owner to permanently delete one complete operation.
-- The existing participant foreign key uses ON DELETE CASCADE, so participant links,
-- reports and private plans are removed with the parent operation in one transaction.

create or replace function public.delete_travian_operation(p_operation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=public,extensions
as $$
declare
  v_user uuid := auth.uid();
  v_deleted_id uuid;
begin
  if v_user is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501';
  end if;

  delete from public.travian_operations
  where id=p_operation_id
    and owner_user_id=v_user
  returning id into v_deleted_id;

  if v_deleted_id is null then
    raise exception 'OPERATION_NOT_FOUND_OR_FORBIDDEN' using errcode='42501';
  end if;

  return jsonb_build_object('deleted',true,'operation_id',v_deleted_id);
end;
$$;

revoke all on function public.delete_travian_operation(uuid) from public,anon,authenticated;
grant execute on function public.delete_travian_operation(uuid) to authenticated;
