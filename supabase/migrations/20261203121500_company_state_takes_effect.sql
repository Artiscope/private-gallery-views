-- Owner page step 3: a paused company stops working.
--
-- Every rule for admins asks "which company is this person in?" through the
-- two helpers below. They now answer "none" while the company is paused, so
-- a paused company's admins can read and change nothing. Nothing is
-- deleted, and it all returns when the owner sets the company to Live or
-- Being set up again.

create or replace function private.my_gallery_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select s.gallery_id from public.staff s
  join public.galleries g on g.id = s.gallery_id
  where s.user_id = auth.uid() and g.state <> 'paused'
$$;

create or replace function private.my_staff_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.staff s
  join public.galleries g on g.id = s.gallery_id
  where s.user_id = auth.uid() and g.state <> 'paused'
$$;

-- Lets the admin pages tell "your company is paused" apart from "this
-- login is not an admin". Gives the signed-in person's own company state
-- and nothing else.
create or replace function public.my_company_state() returns text
language sql stable security definer set search_path = '' as $$
  select g.state from public.staff s
  join public.galleries g on g.id = s.gallery_id
  where s.user_id = auth.uid()
$$;
revoke all on function public.my_company_state() from public, anon;
grant execute on function public.my_company_state() to authenticated;
