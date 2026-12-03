-- Owner page step 3: admins sign in with an email address and password.
--
-- The owner creates the login (in Supabase, with a temporary password) and
-- then links it to the admin on the owner page. Linking is the owner's
-- deliberate act, so nobody can take an admin's place just by signing up
-- with the same email address. A newly linked admin is asked to choose
-- their own password the first time they sign in.

alter table public.staff
  add column must_change_password boolean not null default false;

create or replace function public.admin_link_login(p_staff uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  s public.staff;
  u uuid;
begin
  if not (select private.is_owner()) then
    raise exception 'owners_only' using errcode = '42501';
  end if;
  select * into s from public.staff where id = p_staff;
  if s.id is null then return 'not-found'; end if;
  if s.user_id is not null then return 'linked'; end if;
  select au.id into u from auth.users au
    where lower(au.email) = lower(s.email) and au.email_confirmed_at is not null
    order by au.created_at limit 1;
  if u is null then return 'no-login'; end if;
  if exists (select 1 from public.staff where user_id = u) then return 'in-use'; end if;
  update public.staff set user_id = u, must_change_password = true where id = s.id;
  return 'linked';
end $$;
revoke all on function public.admin_link_login(uuid) from public, anon;
grant execute on function public.admin_link_login(uuid) to authenticated;
