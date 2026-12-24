-- V703: owner-managed frequent Travian players with safe initial village prefill.
-- Roster data stays in toolkit_sync_data under its existing auth.uid() RLS policy.
-- This RPC creates one private participant link and seeds only the selected village metadata.
create or replace function public.add_travian_operation_participant_with_profile(
  p_operation_id uuid,
  p_display_name text,
  p_profile jsonb
)
returns jsonb
language plpgsql
security definer
set search_path=public,extensions
as $$
declare
  v_user uuid := auth.uid();
  v_token text;
  v_part public.travian_operation_participants%rowtype;
  v_item jsonb;
  v_villages jsonb := '[]'::jsonb;
  v_seen_coords text[] := '{}';
  v_name text;
  v_coord text;
  v_x integer;
  v_y integer;
  v_arena integer;
  v_boots text;
  v_tribe text;
begin
  if v_user is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501';
  end if;
  if char_length(trim(coalesce(p_display_name,''))) not between 1 and 80 then
    raise exception 'INVALID_PARTICIPANT_NAME' using errcode='22023';
  end if;
  if jsonb_typeof(coalesce(p_profile,'{}'::jsonb)) <> 'object'
     or jsonb_typeof(coalesce(p_profile->'villages','[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_profile->'villages','[]'::jsonb)) not between 1 and 20
     or octet_length(coalesce(p_profile,'{}'::jsonb)::text) > 262144 then
    raise exception 'INVALID_PREFILLED_VILLAGES' using errcode='22023';
  end if;
  if not exists (
    select 1 from public.travian_operations
    where id=p_operation_id and owner_user_id=v_user and status<>'closed'
  ) then
    raise exception 'OPERATION_NOT_FOUND_OR_FORBIDDEN' using errcode='42501';
  end if;
  for v_item in select value from jsonb_array_elements(p_profile->'villages') loop
    if jsonb_typeof(v_item) <> 'object' then raise exception 'INVALID_PREFILLED_VILLAGE' using errcode='22023'; end if;
    v_name := left(trim(coalesce(v_item->>'villageName','')),80);
    v_coord := trim(coalesce(v_item->>'coord',''));
    if v_name='' or v_coord !~ '^-?[0-9]+\|-?[0-9]+$' then
      raise exception 'INVALID_PREFILLED_VILLAGE_COORDINATE' using errcode='22023';
    end if;
    v_x := split_part(v_coord,'|',1)::integer;
    v_y := split_part(v_coord,'|',2)::integer;
    if abs(v_x)>400 or abs(v_y)>400 then raise exception 'PREFILLED_VILLAGE_COORDINATE_OUT_OF_RANGE' using errcode='22023'; end if;
    v_coord := v_x::text||'|'||v_y::text;
    if v_coord = any(v_seen_coords) then raise exception 'DUPLICATE_PREFILLED_VILLAGE_COORDINATE' using errcode='22023'; end if;
    v_seen_coords := array_append(v_seen_coords,v_coord);
    if coalesce(v_item->>'arenaLevel','0') !~ '^[0-9]+$' then raise exception 'INVALID_PREFILLED_ARENA_LEVEL' using errcode='22023'; end if;
    v_arena := (v_item->>'arenaLevel')::integer;
    if v_arena<0 or v_arena>20 then raise exception 'INVALID_PREFILLED_ARENA_LEVEL' using errcode='22023'; end if;
    v_boots := coalesce(v_item->>'artifactBoots','none');
    if v_boots not in ('none','large','small_unique') then raise exception 'INVALID_PREFILLED_HERO_BOOTS' using errcode='22023'; end if;
    v_tribe := coalesce(v_item->>'tribe','germanic');
    if v_tribe not in ('germanic','gaul','roman') then raise exception 'INVALID_PREFILLED_TRIBE' using errcode='22023'; end if;
    v_villages := v_villages || jsonb_build_array(jsonb_build_object(
      'villageName',v_name,'coord',v_coord,'x',v_x,'y',v_y,'arenaLevel',v_arena,
      'artifactBoots',v_boots,'hasArtifactBoots',v_boots<>'none','tribe',v_tribe
    ));
  end loop;
  v_token := encode(extensions.gen_random_bytes(32),'hex');
  insert into public.travian_operation_participants(operation_id,display_name,token_hash,profile_payload)
  values(p_operation_id,trim(p_display_name),public.travian_ops_token_hash(v_token),jsonb_build_object('villages',v_villages))
  returning * into v_part;
  update public.travian_operations set updated_at=now() where id=p_operation_id;
  return jsonb_build_object('participant_id',v_part.id,'display_name',v_part.display_name,'token',v_token);
end;
$$;
revoke all on function public.add_travian_operation_participant_with_profile(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.add_travian_operation_participant_with_profile(uuid,text,jsonb) to authenticated;
