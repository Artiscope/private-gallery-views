-- One-step staff logins, and taking a person off the staff.
--
-- The admin area's server function creates a login, resets a password, or
-- removes a person. It needs the secret key for the login itself, so these
-- helpers run only for the server, and each checks for itself that the
-- person asking is on the owner list.

alter table public.staff add column stopped_at timestamptz;

-- Who a login would be made for, and whether that email already has one.
create or replace function public.staff_login_details(p_staff uuid, p_actor uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  s public.staff;
  existing uuid;
begin
  if p_actor is null or not exists (select 1 from public.owners where user_id = p_actor) then
    raise exception 'owners_only' using errcode = '42501';
  end if;
  select * into s from public.staff where id = p_staff and stopped_at is null;
  if s.id is null then raise exception 'not_found' using errcode = '22023'; end if;
  select au.id into existing from auth.users au where lower(au.email) = lower(s.email) order by au.created_at limit 1;
  return jsonb_build_object(
    'email', lower(s.email), 'user_id', s.user_id, 'existing_user_id', existing,
    -- A login that belongs to an admin of the software, or to another staff
    -- member, is never touched from here.
    'belongs_to_admin', exists (select 1 from public.owners o where o.user_id = coalesce(s.user_id, existing) or lower(o.email) = lower(s.email)),
    'in_use', existing is not null and s.user_id is null and exists (select 1 from public.staff x where x.user_id = existing));
end $$;
revoke all on function public.staff_login_details(uuid, uuid) from public, anon, authenticated;
grant execute on function public.staff_login_details(uuid, uuid) to service_role;

-- Records the login against the person and asks them to choose their own
-- password next time they sign in.
create or replace function public.staff_login_record(p_staff uuid, p_user uuid, p_actor uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_actor is null or not exists (select 1 from public.owners where user_id = p_actor) then
    raise exception 'owners_only' using errcode = '42501';
  end if;
  update public.staff set user_id = p_user, must_change_password = true
    where id = p_staff and stopped_at is null and (user_id is null or user_id = p_user);
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
end $$;
revoke all on function public.staff_login_record(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.staff_login_record(uuid, uuid, uuid) to service_role;

-- Takes a person off the staff. Their private views either move to a
-- colleague in the same company, or are closed. Gives back the login to
-- delete, if they had one that is not also an admin's.
create or replace function public.staff_remove(p_staff uuid, p_take_over uuid, p_actor uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s public.staff;
  t public.staff;
  moved int := 0;
  closed int := 0;
  login uuid;
begin
  if p_actor is null or not exists (select 1 from public.owners where user_id = p_actor) then
    raise exception 'owners_only' using errcode = '42501';
  end if;
  select * into s from public.staff where id = p_staff and stopped_at is null;
  if s.id is null then raise exception 'not_found' using errcode = '22023'; end if;
  if p_take_over is not null then
    select * into t from public.staff where id = p_take_over and stopped_at is null;
    if t.id is null or t.gallery_id <> s.gallery_id or t.id = s.id then
      raise exception 'bad_colleague' using errcode = '22023';
    end if;
    update public.viewings set staff_id = t.id where staff_id = s.id;
    get diagnostics moved = row_count;
  else
    update public.viewings set closed_at = now() where staff_id = s.id and closed_at is null;
    get diagnostics closed = row_count;
  end if;

  login := case when s.user_id is not null and not exists (select 1 from public.owners o where o.user_id = s.user_id) then s.user_id end;
  if exists (select 1 from public.viewings where staff_id = s.id) then
    -- Closed views still name who prepared them, so the person's details
    -- stay on record, with no login and marked as stopped.
    update public.staff set user_id = null, must_change_password = false, stopped_at = now() where id = s.id;
  else
    delete from public.staff where id = s.id;
  end if;
  return jsonb_build_object('name', s.name, 'user_id', login, 'moved', moved, 'closed', closed);
end $$;
revoke all on function public.staff_remove(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.staff_remove(uuid, uuid, uuid) to service_role;

-- Stopped people no longer count as staff on the companies list.
create or replace function public.admin_company_list()
returns table (
  id uuid, name text, state text, works_source text,
  salespeople bigint, private_views_this_month bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_owner()) then
    raise exception 'owners_only' using errcode = '42501';
  end if;
  return query
    select g.id, g.name, g.state, g.works_source,
      (select count(*) from public.staff s where s.gallery_id = g.id and s.stopped_at is null),
      (select count(*) from public.viewings v
        where v.gallery_id = g.id and v.kind = 'private'
          and v.created_at >= date_trunc('month', now()))
    from public.galleries g
    order by g.name;
end $$;
