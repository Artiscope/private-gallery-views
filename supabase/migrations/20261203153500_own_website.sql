-- Private views inside a company's own website.
--
-- The admin switches this on per company. The company then names the one
-- page of its website that holds the gallery code; private views may be
-- framed only by that website.
alter table public.galleries
  add column allow_own_website boolean not null default false,
  add column website_page_url text
    check (website_page_url is null or (length(website_page_url) <= 500 and website_page_url ~ '^https://[^\s/?#]+\.[^\s/?#]+(/[^\s?#]*)?$'));

-- Staff may also set that page address, but only where the admin has
-- switched the feature on. Everything else about this function is as before.
create or replace function public.update_my_gallery(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  g uuid := private.my_gallery_id();
  v_name text := left(trim(coalesce(p->>'name', '')), 200);
  v_logo text := nullif(p->>'logo', '');
  v_accent text := nullif(p->>'accent_colour', '');
  v_wall text := nullif(p->>'feature_wall_colour', '');
  v_page text := nullif(trim(coalesce(p->>'website_page_url', '')), '');
begin
  if g is null then raise exception 'staff_only' using errcode = '42501'; end if;
  if v_name = '' then raise exception 'name_missing' using errcode = '22023'; end if;
  if v_accent is not null and v_accent !~ '^#[0-9a-fA-F]{6}$' then raise exception 'bad_colour' using errcode = '22023'; end if;
  if v_wall is not null and v_wall !~ '^#[0-9a-fA-F]{6}$' then raise exception 'bad_colour' using errcode = '22023'; end if;
  if v_logo is not null and v_logo !~ ('^' || g::text || '/_brand/[A-Za-z0-9._-]+$') then
    raise exception 'bad_logo' using errcode = '22023';
  end if;
  if v_page is not null and (length(v_page) > 500 or v_page !~ '^https://[^\s/?#]+\.[^\s/?#]+(/[^\s?#]*)?$') then
    raise exception 'bad_page' using errcode = '22023';
  end if;
  update public.galleries
    set name = v_name, logo = v_logo, accent_colour = v_accent, feature_wall_colour = v_wall,
        -- Only when the admin has switched the feature on, and only when the
        -- page address was sent at all.
        website_page_url = case when allow_own_website and p ? 'website_page_url' then v_page else website_page_url end
    where id = g;
end $$;
revoke all on function public.update_my_gallery(jsonb) from public, anon;
grant execute on function public.update_my_gallery(jsonb) to authenticated;
