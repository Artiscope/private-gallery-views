-- Changing an open view's works and options (4 December 2026): "Change
-- works" in My viewings. The link and the viewer's name stay the same.
-- Runs as the member (security invoker), so the usual rules apply: only
-- views and works of their own company. All or nothing, so a viewer never
-- sees a half-changed view.
create or replace function public.update_viewing(p_id uuid, p jsonb)
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v public.viewings;
  ids uuid[];
  lead uuid;
  i int;
  v_room text := nullif(p->>'room_style', '');
begin
  select * into v from public.viewings where id = p_id;
  if v.id is null then raise exception 'not_found' using errcode = '22023'; end if;
  if v.closed_at is not null or v.ends_at <= now() then raise exception 'view_closed' using errcode = '22023'; end if;
  if v.kind = 'show' and coalesce(trim(p->>'exhibition_title'), '') = '' then
    raise exception 'show_title_missing' using errcode = '22023';
  end if;
  select array_agg(x::uuid) into ids from jsonb_array_elements_text(coalesce(p->'work_ids', '[]'::jsonb)) as x;
  if ids is null or array_length(ids, 1) = 0 then raise exception 'no_works' using errcode = '22023'; end if;
  if array_length(ids, 1) > 15 then raise exception 'too_many_works' using errcode = '22023'; end if;
  lead := coalesce(nullif(p->>'lead_work_id', '')::uuid, ids[1]);
  if not (lead = any(ids)) then lead := ids[1]; end if;
  if (p->>'ends_at') is not null and (p->>'ends_at')::timestamptz <= now() then
    raise exception 'end_date_past' using errcode = '22023';
  end if;
  if v_room is not null and v_room not in ('classic', 'modern') then v_room := null; end if;

  update public.viewings set
    exhibition_title = nullif(left(trim(coalesce(p->>'exhibition_title', '')), 200), ''),
    note = nullif(left(trim(coalesce(p->>'note', '')), 2000), ''),
    show_prices = coalesce((p->>'show_prices')::boolean, show_prices),
    ends_at = coalesce((p->>'ends_at')::timestamptz, ends_at),
    room_style = v_room
  where id = p_id;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;

  delete from public.viewing_works where viewing_id = p_id;
  for i in 1 .. array_length(ids, 1) loop
    insert into public.viewing_works (viewing_id, work_id, position, is_lead)
    values (p_id, ids[i], i, ids[i] = lead);
  end loop;
end $$;
revoke execute on function public.update_viewing(uuid, jsonb) from public, anon;
grant execute on function public.update_viewing(uuid, jsonb) to authenticated;
