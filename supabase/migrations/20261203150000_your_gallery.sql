-- "Your gallery": staff set their own company's name, logo and two colours.
-- Nothing else about the company (state, switches, artwork source) can be
-- changed this way, and never another company.
create or replace function public.update_my_gallery(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  g uuid := private.my_gallery_id();
  v_name text := left(trim(coalesce(p->>'name', '')), 200);
  v_logo text := nullif(p->>'logo', '');
  v_accent text := nullif(p->>'accent_colour', '');
  v_wall text := nullif(p->>'feature_wall_colour', '');
begin
  if g is null then raise exception 'staff_only' using errcode = '42501'; end if;
  if v_name = '' then raise exception 'name_missing' using errcode = '22023'; end if;
  if v_accent is not null and v_accent !~ '^#[0-9a-fA-F]{6}$' then raise exception 'bad_colour' using errcode = '22023'; end if;
  if v_wall is not null and v_wall !~ '^#[0-9a-fA-F]{6}$' then raise exception 'bad_colour' using errcode = '22023'; end if;
  -- A logo must be a picture in this company's own folder.
  if v_logo is not null and v_logo !~ ('^' || g::text || '/_brand/[A-Za-z0-9._-]+$') then
    raise exception 'bad_logo' using errcode = '22023';
  end if;
  update public.galleries
    set name = v_name, logo = v_logo, accent_colour = v_accent, feature_wall_colour = v_wall
    where id = g;
end $$;
revoke all on function public.update_my_gallery(jsonb) from public, anon;
grant execute on function public.update_my_gallery(jsonb) to authenticated;

-- The software's admin may add, see and clear pictures for any company, so
-- a logo can be uploaded from the admin area too.
create policy "owner read images" on storage.objects
  for select to authenticated using (bucket_id = 'works' and (select private.is_owner()));
create policy "owner upload images" on storage.objects
  for insert to authenticated with check (bucket_id = 'works' and (select private.is_owner()));
create policy "owner remove images" on storage.objects
  for delete to authenticated using (bucket_id = 'works' and (select private.is_owner()));
