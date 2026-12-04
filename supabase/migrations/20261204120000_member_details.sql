-- Changing a member's details (4 December 2026).
--
-- 1. A member may change only their own name (and clear the "choose your
--    own password" flag once they have). Their sign-in email, phone,
--    company and login stay as the admin set them.
-- 2. The admin changes a member's name, sign-in email and phone through the
--    server, which needs the secret key to move the login to a new email.
--    These helpers run only for the server, and each checks for itself
--    that the person asking is on the owner list.

create or replace function private.staff_self_update_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Only a signed-in person who is not the admin is limited. The server
  -- (no signed-in person) and the admin pass.
  if (select auth.uid()) is not null and not private.is_owner() then
    if new.id is distinct from old.id
       or new.gallery_id is distinct from old.gallery_id
       or new.user_id is distinct from old.user_id
       or new.email is distinct from old.email
       or new.phone is distinct from old.phone
       or new.whatsapp is distinct from old.whatsapp
       or new.stopped_at is distinct from old.stopped_at
       or new.created_at is distinct from old.created_at
       or (new.must_change_password and not old.must_change_password) then
      raise exception 'members_change_name_only' using errcode = '42501';
    end if;
    if length(trim(new.name)) = 0 or length(new.name) > 200 then
      raise exception 'name_needed' using errcode = '22023';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists staff_self_update_guard on public.staff;
create trigger staff_self_update_guard before update on public.staff
  for each row execute function private.staff_self_update_guard();

-- Checks a change of details before the server moves the login. Gives back
-- the login to move (if any) and whether the email changes.
create or replace function public.staff_details_check(p_staff uuid, p_email text, p_actor uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  s public.staff;
  e text := lower(trim(p_email));
begin
  if p_actor is null or not exists (select 1 from public.owners where user_id = p_actor) then
    raise exception 'owners_only' using errcode = '42501';
  end if;
  select * into s from public.staff where id = p_staff and stopped_at is null;
  if s.id is null then raise exception 'not_found' using errcode = '22023'; end if;
  if e !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'check_details' using errcode = '22023'; end if;
  if lower(s.email) <> e then
    if exists (select 1 from public.staff x where x.id <> s.id and x.stopped_at is null and lower(x.email) = e) then
      raise exception 'email_taken' using errcode = '22023';
    end if;
    if exists (select 1 from public.owners o where lower(o.email) = e)
       or exists (select 1 from public.owners o where o.user_id = s.user_id) then
      raise exception 'belongs_to_admin' using errcode = '22023';
    end if;
    if exists (select 1 from auth.users au where lower(au.email) = e and au.id is distinct from s.user_id) then
      raise exception 'email_taken' using errcode = '22023';
    end if;
  end if;
  return jsonb_build_object('user_id', s.user_id, 'email_changes', lower(s.email) <> e);
end $$;
revoke all on function public.staff_details_check(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.staff_details_check(uuid, text, uuid) to service_role;

-- Saves the new details once the login (if any) has moved.
create or replace function public.staff_details_save(p_staff uuid, p_name text, p_email text, p_phone text, p_actor uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_actor is null or not exists (select 1 from public.owners where user_id = p_actor) then
    raise exception 'owners_only' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_name, ''))) = 0 then raise exception 'check_details' using errcode = '22023'; end if;
  update public.staff
     set name = left(trim(p_name), 200), email = lower(trim(p_email)), phone = nullif(left(trim(coalesce(p_phone, '')), 40), '')
   where id = p_staff and stopped_at is null;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
end $$;
revoke all on function public.staff_details_save(uuid, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.staff_details_save(uuid, text, text, text, uuid) to service_role;
