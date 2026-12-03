-- ArtCMS integration. Salespeople create private views inside ArtCMS; our
-- server (holding a shared secret) calls these functions with the secret
-- database key. Nobody else can run them: not visitors, not signed-in staff.
--
-- Everything here is additive. Views made by hand in the staff pages keep
-- working as before (source = 'manual').

alter table public.galleries add column if not exists external_id text unique;
alter table public.works add column if not exists image_source text;      -- where a copied picture came from
alter table public.viewings add column if not exists source text not null default 'manual';
alter table public.viewings add column if not exists external_id text;     -- ArtCMS's own id for the private view
create unique index if not exists viewings_source_external_idx on public.viewings(source, external_id) where external_id is not null;
create unique index if not exists staff_gallery_email_idx on public.staff(gallery_id, lower(email));

-- Creates (or, sent again with the same ArtCMS id, replaces) a private view.
-- p = { gallery: { id, name }, salesperson: { name, email, phone?, whatsapp? },
--       view: { id, collector_name, exhibition_title?, note?, show_prices?, ends_at?, lead_work_id? },
--       works: [ { id, title, artist, year?, medium?, width_cm, height_cm, framed?, frame_colour?,
--                  price?, url?, image_thumb?, image_large?, image_detail?, image_source? } ] }
create or replace function public.artcms_create_viewing(p jsonb)
returns table (id uuid, token text, created boolean)
language plpgsql security definer set search_path = '' as $$
declare
  g public.galleries;
  s public.staff;
  v public.viewings;
  w jsonb;
  work_id uuid;
  n int := coalesce(jsonb_array_length(p->'works'), 0);
  i int := 0;
  lead_ext text := nullif(p->'view'->>'lead_work_id', '');
  ends timestamptz := coalesce(nullif(p->'view'->>'ends_at', '')::timestamptz, now() + interval '30 days');
  s_email text := lower(trim(coalesce(p->'salesperson'->>'email', '')));
  is_new boolean := false;
  has_lead boolean := false;
begin
  if coalesce(trim(p->'gallery'->>'id'), '') = '' or coalesce(trim(p->'gallery'->>'name'), '') = '' then
    raise exception 'gallery_missing' using errcode = '22023';
  end if;
  if coalesce(trim(p->'salesperson'->>'name'), '') = '' or s_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'salesperson_missing' using errcode = '22023';
  end if;
  if coalesce(trim(p->'view'->>'id'), '') = '' or coalesce(trim(p->'view'->>'collector_name'), '') = '' then
    raise exception 'view_missing' using errcode = '22023';
  end if;
  if n = 0 then raise exception 'no_works' using errcode = '22023'; end if;
  if n > 15 then raise exception 'too_many_works' using errcode = '22023'; end if;
  if ends <= now() then raise exception 'end_date_past' using errcode = '22023'; end if;

  -- The gallery, by ArtCMS's id for it.
  insert into public.galleries (name, external_id)
  values (left(trim(p->'gallery'->>'name'), 200), left(trim(p->'gallery'->>'id'), 200))
  on conflict (external_id) do update set name = excluded.name
  returning * into g;

  -- The salesperson, by email within the gallery. Their name and numbers
  -- follow ArtCMS each time, so a changed number is picked up.
  select * into s from public.staff st where st.gallery_id = g.id and lower(st.email) = s_email;
  if s.id is null then
    insert into public.staff (gallery_id, name, email, phone, whatsapp)
    values (g.id, left(trim(p->'salesperson'->>'name'), 200), s_email,
            nullif(left(trim(coalesce(p->'salesperson'->>'phone', '')), 40), ''),
            nullif(left(trim(coalesce(p->'salesperson'->>'whatsapp', p->'salesperson'->>'phone', '')), 40), ''))
    returning * into s;
  else
    update public.staff st set
      name = left(trim(p->'salesperson'->>'name'), 200),
      phone = coalesce(nullif(left(trim(coalesce(p->'salesperson'->>'phone', '')), 40), ''), st.phone),
      whatsapp = coalesce(nullif(left(trim(coalesce(p->'salesperson'->>'whatsapp', p->'salesperson'->>'phone', '')), 40), ''), st.whatsapp)
    where st.id = s.id returning * into s;
  end if;

  -- The view itself.
  select * into v from public.viewings vw where vw.source = 'artcms' and vw.external_id = trim(p->'view'->>'id');
  if v.id is null then
    is_new := true;
    insert into public.viewings (gallery_id, staff_id, kind, source, external_id, collector_name, exhibition_title, note, show_prices, ends_at)
    values (g.id, s.id, 'private', 'artcms', left(trim(p->'view'->>'id'), 200),
            left(trim(p->'view'->>'collector_name'), 200),
            nullif(left(trim(coalesce(p->'view'->>'exhibition_title', '')), 200), ''),
            nullif(left(trim(coalesce(p->'view'->>'note', '')), 2000), ''),
            coalesce((p->'view'->>'show_prices')::boolean, true), ends)
    returning * into v;
  else
    if v.gallery_id <> g.id then raise exception 'view_belongs_elsewhere' using errcode = '22023'; end if;
    update public.viewings vw set
      staff_id = s.id,
      collector_name = left(trim(p->'view'->>'collector_name'), 200),
      exhibition_title = nullif(left(trim(coalesce(p->'view'->>'exhibition_title', '')), 200), ''),
      note = nullif(left(trim(coalesce(p->'view'->>'note', '')), 2000), ''),
      show_prices = coalesce((p->'view'->>'show_prices')::boolean, true),
      ends_at = ends
    where vw.id = v.id returning * into v;
    delete from public.viewing_works vw where vw.viewing_id = v.id;
  end if;

  -- The works, kept in our library under ArtCMS's ids, then hung in order.
  for w in select * from jsonb_array_elements(p->'works') loop
    i := i + 1;
    if coalesce(trim(w->>'id'), '') = '' or coalesce(trim(w->>'title'), '') = '' or coalesce(trim(w->>'artist'), '') = '' then
      raise exception 'work_details_missing' using errcode = '22023';
    end if;
    if not ((w->>'width_cm')::numeric > 0 and (w->>'width_cm')::numeric <= 2000
        and (w->>'height_cm')::numeric > 0 and (w->>'height_cm')::numeric <= 2000) then
      raise exception 'work_size_missing' using errcode = '22023';
    end if;
    insert into public.works as wk (gallery_id, source, external_id, title, artist, year, medium, width_cm, height_cm,
      framed, frame_colour, price, url, image_thumb, image_large, image_detail, image_source)
    values (g.id, 'artcms', left(trim(w->>'id'), 200), left(trim(w->>'title'), 300), left(trim(w->>'artist'), 200),
      nullif(left(trim(coalesce(w->>'year', '')), 40), ''), nullif(left(trim(coalesce(w->>'medium', '')), 200), ''),
      (w->>'width_cm')::numeric, (w->>'height_cm')::numeric,
      coalesce((w->>'framed')::boolean, false),
      case when coalesce(w->>'frame_colour', '') ~ '^#[0-9a-fA-F]{6}$' then w->>'frame_colour' end,
      nullif(left(trim(coalesce(w->>'price', '')), 80), ''),
      case when coalesce(w->>'url', '') ~ '^https://' then left(w->>'url', 500) end,
      nullif(w->>'image_thumb', ''), nullif(w->>'image_large', ''), nullif(w->>'image_detail', ''), nullif(w->>'image_source', ''))
    on conflict (gallery_id, source, external_id) do update set
      title = excluded.title, artist = excluded.artist, year = excluded.year, medium = excluded.medium,
      width_cm = excluded.width_cm, height_cm = excluded.height_cm, framed = excluded.framed,
      frame_colour = excluded.frame_colour, price = excluded.price, url = excluded.url,
      image_thumb = coalesce(excluded.image_thumb, wk.image_thumb),
      image_large = coalesce(excluded.image_large, wk.image_large),
      image_detail = coalesce(excluded.image_detail, wk.image_detail),
      image_source = coalesce(excluded.image_source, wk.image_source),
      archived = false, updated_at = now()
    returning wk.id into work_id;

    insert into public.viewing_works (viewing_id, work_id, position, is_lead)
    values (v.id, work_id, i, (lead_ext is not null and trim(w->>'id') = lead_ext and not has_lead) or (lead_ext is null and i = 1));
    if (lead_ext is not null and trim(w->>'id') = lead_ext) or (lead_ext is null and i = 1) then has_lead := true; end if;
  end loop;
  -- A lead that is not among the works: the first work leads.
  if not has_lead then
    update public.viewing_works vw set is_lead = true where vw.viewing_id = v.id and vw.position = 1;
  end if;

  return query select v.id, v.token, is_new;
end $$;

-- Closes a view, reopens it or changes its end date, by ArtCMS's id for it.
-- p = { view_id, close?: true|false, ends_at? }
create or replace function public.artcms_update_viewing(p jsonb)
returns table (id uuid, token text, ends_at timestamptz, closed_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v public.viewings;
begin
  select * into v from public.viewings vw where vw.source = 'artcms' and vw.external_id = trim(coalesce(p->>'view_id', ''));
  if v.id is null then raise exception 'view_not_found' using errcode = '22023'; end if;
  if (p->>'ends_at') is not null then
    if (p->>'ends_at')::timestamptz <= now() then raise exception 'end_date_past' using errcode = '22023'; end if;
    update public.viewings vw set ends_at = (p->>'ends_at')::timestamptz where vw.id = v.id;
  end if;
  if (p->>'close') is not null then
    update public.viewings vw set closed_at = case when (p->>'close')::boolean then coalesce(vw.closed_at, now()) end where vw.id = v.id;
  end if;
  return query select vw.id, vw.token, vw.ends_at, vw.closed_at from public.viewings vw where vw.id = v.id;
end $$;

revoke execute on function public.artcms_create_viewing(jsonb) from public, anon, authenticated;
revoke execute on function public.artcms_update_viewing(jsonb) from public, anon, authenticated;
grant execute on function public.artcms_create_viewing(jsonb) to service_role;
grant execute on function public.artcms_update_viewing(jsonb) to service_role;
