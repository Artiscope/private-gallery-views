-- Admin page for companies, step 1: the database.
--
-- Adds to each company (the `galleries` table): its state, where its
-- artworks come from, and six on or off switches for what collectors can
-- do. Adds an owner list. Only people on that list can see every company
-- and change these settings. Salespeople keep exactly what they had: they
-- read their own company and cannot change any of this.

-- ---------- New details on each company ----------

alter table public.galleries
  add column state text not null default 'setup'
    check (state in ('live', 'setup', 'paused')),
  add column works_source text not null default 'manual'
    check (works_source in ('manual', 'artcms', 'shopify', 'website')),
  -- Shop or website address. For ArtCMS the ID lives in external_id, which
  -- the ArtCMS link already uses to find the company.
  add column works_source_address text
    check (works_source_address is null or length(works_source_address) <= 500),
  add column allow_keep boolean not null default true,
  add column allow_room_view boolean not null default true,
  add column allow_call_request boolean not null default false,
  add column allow_whatsapp boolean not null default false,
  add column allow_email boolean not null default false,
  add column allow_scale boolean not null default false,
  add column updated_at timestamptz not null default now();

create trigger galleries_touch_updated_at
  before update on public.galleries
  for each row execute function private.touch_updated_at();

-- Grove Gallery: live, artworks from ArtCMS, Keep a work and View in a
-- room on, the other four off. Its ArtCMS ID is added on the admin page
-- once ArtCMS supplies it. Every other company starts as "being set up".
insert into public.galleries (name, state, works_source)
select 'Grove Gallery', 'live', 'artcms'
where not exists (select 1 from public.galleries where name = 'Grove Gallery');

-- ---------- The owner list ----------

-- The email is who the place is kept for. The login (user_id) is linked by
-- hand once that person has created it, so nobody can become an owner just
-- by signing up with the same email address.
create table public.owners (
  email text primary key check (email = lower(email)),
  user_id uuid unique references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.owners enable row level security;
revoke all on public.owners from public, anon, authenticated;

insert into public.owners (email) values ('manish@artiscope.co.uk')
on conflict (email) do nothing;

-- True only for a signed-in person whose login is linked on the owner list.
create or replace function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.owners where user_id = auth.uid())
$$;
revoke all on function private.is_owner() from public, anon;
grant execute on function private.is_owner() to authenticated;

-- ---------- What an owner may do ----------

-- Companies: see all, add, change. No delete (pausing is the way to stop one).
create policy "owner read companies" on public.galleries
  for select to authenticated using ((select private.is_owner()));
create policy "owner add companies" on public.galleries
  for insert to authenticated with check ((select private.is_owner()));
create policy "owner edit companies" on public.galleries
  for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

-- Salespeople: see all, add, change (name, email, phone only).
create policy "owner read salespeople" on public.staff
  for select to authenticated using ((select private.is_owner()));
create policy "owner add salespeople" on public.staff
  for insert to authenticated with check ((select private.is_owner()));
create policy "owner edit salespeople" on public.staff
  for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

-- The list on the first admin screen. It gives counts only, so the owner
-- never needs to read another company's collectors or private views.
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
      (select count(*) from public.staff s where s.gallery_id = g.id),
      (select count(*) from public.viewings v
        where v.gallery_id = g.id and v.kind = 'private'
          and v.created_at >= date_trunc('month', now()))
    from public.galleries g
    order by g.name;
end $$;
revoke all on function public.admin_company_list() from public, anon;
grant execute on function public.admin_company_list() to authenticated;
