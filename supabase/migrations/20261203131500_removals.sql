-- Removing things for good (the admin's request, 3 December 2026).
--
--  * Staff can remove artworks from their own company's library. A removed
--    work is taken out of any private views it hangs in; a view left with
--    no works is closed.
--  * The software's admin can remove a whole company, but only once it is
--    paused, only by typing its name, and never a protected company.

-- ---------- A company that can never be removed ----------
alter table public.galleries add column protected boolean not null default false;
update public.galleries set protected = true where name = 'Grove Gallery';

-- ---------- Staff: remove artworks ----------
-- Staff may delete pictures in their own company's folder.
create policy "staff remove own gallery images" on storage.objects
  for delete to authenticated using (
    bucket_id = 'works' and (storage.foldername(name))[1] = (select private.my_gallery_id())::text);

-- Removes the given works if they belong to the signed-in person's company
-- (others are ignored). Gives back the picture files to delete.
create or replace function public.remove_works(p_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  g uuid := private.my_gallery_id();
  ids uuid[];
  paths text[];
  touched uuid[];
  closed int := 0;
begin
  if g is null then raise exception 'staff_only' using errcode = '42501'; end if;
  select array_agg(w.id),
         array_remove(array_agg(w.image_thumb) || array_agg(w.image_large) || array_agg(w.image_detail), null)
    into ids, paths
    from public.works w where w.gallery_id = g and w.id = any(p_ids);
  if ids is null then
    return jsonb_build_object('removed', 0, 'work_ids', '[]'::jsonb, 'paths', '[]'::jsonb, 'views_closed', 0);
  end if;

  select array_agg(distinct vw.viewing_id) into touched from public.viewing_works vw where vw.work_id = any(ids);
  delete from public.events e where e.work_id = any(ids);
  update public.call_requests c set work_id = null where c.work_id = any(ids);
  delete from public.viewing_works vw where vw.work_id = any(ids);

  if touched is not null then
    -- If the main work went, the first remaining work takes the main wall.
    update public.viewing_works vw set is_lead = true
      where vw.viewing_id = any(touched)
        and not exists (select 1 from public.viewing_works x where x.viewing_id = vw.viewing_id and x.is_lead)
        and vw.position = (select min(y.position) from public.viewing_works y where y.viewing_id = vw.viewing_id);
    -- A view with nothing left to show is closed.
    update public.viewings v set closed_at = now()
      where v.id = any(touched) and v.closed_at is null
        and not exists (select 1 from public.viewing_works x where x.viewing_id = v.id);
    get diagnostics closed = row_count;
  end if;

  delete from public.works w where w.id = any(ids);
  return jsonb_build_object('removed', coalesce(array_length(ids, 1), 0), 'work_ids', to_jsonb(ids),
                            'paths', to_jsonb(paths), 'views_closed', closed);
end $$;
revoke all on function public.remove_works(uuid[]) from public, anon;
grant execute on function public.remove_works(uuid[]) to authenticated;

-- ---------- Admin: remove a company ----------
-- What would go, for the confirmation on the admin's page.
create or replace function public.admin_company_removal_summary(p_company uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare g public.galleries;
begin
  if not (select private.is_owner()) then raise exception 'owners_only' using errcode = '42501'; end if;
  select * into g from public.galleries where id = p_company;
  if g.id is null then return null; end if;
  return jsonb_build_object('name', g.name, 'state', g.state, 'protected', g.protected,
    'works', (select count(*) from public.works where gallery_id = g.id),
    'views', (select count(*) from public.viewings where gallery_id = g.id),
    'staff', (select count(*) from public.staff where gallery_id = g.id));
end $$;
revoke all on function public.admin_company_removal_summary(uuid) from public, anon;
grant execute on function public.admin_company_removal_summary(uuid) to authenticated;

-- The removal itself. Only the server may run it (it also has to delete
-- pictures and logins, which need the secret key), and it checks for
-- itself that the person asking is on the owner list.
create or replace function public.remove_company_data(p_company uuid, p_name text, p_actor uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  g public.galleries;
  users uuid[];
begin
  if p_actor is null or not exists (select 1 from public.owners where user_id = p_actor) then
    raise exception 'owners_only' using errcode = '42501';
  end if;
  select * into g from public.galleries where id = p_company;
  if g.id is null then raise exception 'not_found' using errcode = '22023'; end if;
  if g.protected then raise exception 'protected' using errcode = '22023'; end if;
  if g.state <> 'paused' then raise exception 'not_paused' using errcode = '22023'; end if;
  if lower(trim(coalesce(p_name, ''))) <> lower(trim(g.name)) then raise exception 'name_mismatch' using errcode = '22023'; end if;

  -- The staff's logins go too, unless a login also belongs to an admin.
  select coalesce(array_agg(s.user_id), '{}') into users from public.staff s
    where s.gallery_id = g.id and s.user_id is not null
      and not exists (select 1 from public.owners o where o.user_id = s.user_id);

  delete from public.viewings where gallery_id = g.id;   -- with their works list, activity and call requests
  delete from public.works where gallery_id = g.id;
  delete from public.staff where gallery_id = g.id;
  delete from public.galleries where id = g.id;
  return jsonb_build_object('name', g.name, 'gallery_id', g.id, 'user_ids', to_jsonb(users));
end $$;
revoke all on function public.remove_company_data(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.remove_company_data(uuid, text, uuid) to service_role;
