-- Creates a private view and its list of works in one step, so a viewing
-- is never left half made. Runs as the signed-in salesperson, so every
-- security rule still applies (it cannot create anything they could not
-- create by hand).
create or replace function public.create_viewing(p jsonb)
returns table (id uuid, token text)
language plpgsql security invoker set search_path = '' as $$
declare
  v public.viewings;
  ids uuid[];
  lead uuid;
  i int;
begin
  if coalesce(trim(p->>'collector_name'), '') = '' then
    raise exception 'collector_name_missing' using errcode = '22023';
  end if;
  select array_agg(x::uuid) into ids from jsonb_array_elements_text(coalesce(p->'work_ids', '[]'::jsonb)) as x;
  if ids is null or array_length(ids, 1) = 0 then
    raise exception 'no_works' using errcode = '22023';
  end if;
  if array_length(ids, 1) > 20 then
    raise exception 'too_many_works' using errcode = '22023';
  end if;
  lead := coalesce(nullif(p->>'lead_work_id', '')::uuid, ids[1]);
  if not (lead = any(ids)) then lead := ids[1]; end if;
  if (p->>'ends_at') is not null and (p->>'ends_at')::timestamptz <= now() then
    raise exception 'end_date_past' using errcode = '22023';
  end if;

  insert into public.viewings (gallery_id, staff_id, collector_name, exhibition_title, note, show_prices, ends_at)
  values (
    (select private.my_gallery_id()), (select private.my_staff_id()),
    left(trim(p->>'collector_name'), 200),
    nullif(left(trim(coalesce(p->>'exhibition_title', '')), 200), ''),
    nullif(left(trim(coalesce(p->>'note', '')), 2000), ''),
    coalesce((p->>'show_prices')::boolean, true),
    coalesce((p->>'ends_at')::timestamptz, now() + interval '30 days')
  )
  returning * into v;

  for i in 1 .. array_length(ids, 1) loop
    insert into public.viewing_works (viewing_id, work_id, position, is_lead)
    values (v.id, ids[i], i, ids[i] = lead);
  end loop;

  return query select v.id, v.token;
end $$;

revoke execute on function public.create_viewing(jsonb) from public, anon;
grant execute on function public.create_viewing(jsonb) to authenticated;
