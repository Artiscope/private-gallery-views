-- Staff pick the room for each private view or show. When none is picked
-- (older views, and views made in ArtCMS) the company's own room is used.
alter table public.viewings add column if not exists room_style text
  check (room_style is null or room_style in ('classic', 'modern'));

create or replace function public.create_viewing(p jsonb)
returns table(id uuid, token text)
language plpgsql set search_path = '' as $$
declare
  v public.viewings;
  ids uuid[];
  lead uuid;
  i int;
  k text := coalesce(p->>'kind', 'private');
  v_room text := nullif(p->>'room_style', '');
begin
  if k not in ('private', 'show') then raise exception 'bad_kind' using errcode = '22023'; end if;
  if k = 'private' and coalesce(trim(p->>'collector_name'), '') = '' then
    raise exception 'collector_name_missing' using errcode = '22023';
  end if;
  if k = 'show' and (coalesce(trim(p->>'exhibition_title'), '') = '' or coalesce(p->>'slug', '') !~ '^[a-z0-9]+(-[a-z0-9]+)*$') then
    raise exception 'show_title_or_address_missing' using errcode = '22023';
  end if;
  if v_room is not null and v_room not in ('classic', 'modern') then
    raise exception 'bad_room' using errcode = '22023';
  end if;
  select array_agg(x::uuid) into ids from jsonb_array_elements_text(coalesce(p->'work_ids', '[]'::jsonb)) as x;
  if ids is null or array_length(ids, 1) = 0 then raise exception 'no_works' using errcode = '22023'; end if;
  if array_length(ids, 1) > 15 then raise exception 'too_many_works' using errcode = '22023'; end if;
  lead := coalesce(nullif(p->>'lead_work_id', '')::uuid, ids[1]);
  if not (lead = any(ids)) then lead := ids[1]; end if;
  if (p->>'ends_at') is not null and (p->>'ends_at')::timestamptz <= now() then
    raise exception 'end_date_past' using errcode = '22023';
  end if;

  insert into public.viewings (gallery_id, staff_id, kind, slug, collector_name, exhibition_title, note, show_prices, ends_at, room_style)
  values (
    (select private.my_gallery_id()), (select private.my_staff_id()), k,
    case when k = 'show' then p->>'slug' end,
    case when k = 'private' then left(trim(p->>'collector_name'), 200) end,
    nullif(left(trim(coalesce(p->>'exhibition_title', '')), 200), ''),
    nullif(left(trim(coalesce(p->>'note', '')), 2000), ''),
    coalesce((p->>'show_prices')::boolean, k = 'private'),
    coalesce((p->>'ends_at')::timestamptz, now() + interval '30 days'),
    v_room
  )
  returning * into v;

  for i in 1 .. array_length(ids, 1) loop
    insert into public.viewing_works (viewing_id, work_id, position, is_lead)
    values (v.id, ids[i], i, ids[i] = lead);
  end loop;

  return query select v.id, v.token;
end $$;
