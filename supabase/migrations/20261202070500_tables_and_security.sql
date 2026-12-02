-- Private gallery views: tables and security rules (stage 6).
--
-- Who can see what:
--  * Staff (signed in) see and change only their own gallery's data.
--  * Collectors never talk to the database. Their page asks our server
--    function for one viewing by its link code; the server uses the secret
--    key and returns only what the page needs.
--  * Anyone else (not signed in) can see nothing: every table has row level
--    security switched on and no rules for them.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------- Tables ----------

create table public.galleries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo text,
  accent_colour text,
  feature_wall_colour text,
  privacy_notice_url text,
  created_at timestamptz not null default now()
);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references public.galleries(id) on delete cascade,
  user_id uuid unique references auth.users(id) on delete set null,
  name text not null,
  email text not null,
  phone text,
  whatsapp text,
  created_at timestamptz not null default now()
);
create index staff_gallery_idx on public.staff(gallery_id);

create table public.works (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references public.galleries(id) on delete cascade,
  title text not null,
  artist text not null,
  year text,
  medium text,
  width_cm numeric(7,1) not null check (width_cm > 0 and width_cm <= 2000),
  height_cm numeric(7,1) not null check (height_cm > 0 and height_cm <= 2000),
  framed boolean not null default false,
  frame_colour text,
  price text,
  url text,
  notes text,
  image_thumb text,   -- storage paths in the private "works" bucket
  image_large text,
  image_detail text,
  source text not null default 'manual',
  external_id text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (gallery_id, source, external_id)
);
create index works_gallery_idx on public.works(gallery_id);

-- Link codes: 24 random letters and digits (about 143 bits), unbiased.
create or replace function private.new_token() returns text
language plpgsql volatile set search_path = '' as $$
declare
  chars constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  b bytea;
  result text := '';
  i int;
begin
  while length(result) < 24 loop
    b := extensions.gen_random_bytes(32);
    for i in 0..31 loop
      exit when length(result) = 24;
      if get_byte(b, i) < 248 then            -- 248 = 4 x 62, keeps it even
        result := result || substr(chars, (get_byte(b, i) % 62) + 1, 1);
      end if;
    end loop;
  end loop;
  return result;
end $$;

create table public.viewings (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references public.galleries(id) on delete cascade,
  staff_id uuid not null references public.staff(id),
  token text not null unique default private.new_token()
    check (token ~ '^[A-Za-z0-9]{22,}$'),
  collector_name text not null,
  exhibition_title text,
  note text,
  show_prices boolean not null default true,
  ends_at timestamptz not null default (now() + interval '30 days'),
  closed_at timestamptz,
  created_at timestamptz not null default now()
);
create index viewings_gallery_idx on public.viewings(gallery_id);
create index viewings_staff_idx on public.viewings(staff_id);

create table public.viewing_works (
  viewing_id uuid not null references public.viewings(id) on delete cascade,
  work_id uuid not null references public.works(id),
  position int not null check (position > 0),
  is_lead boolean not null default false,
  primary key (viewing_id, work_id),
  unique (viewing_id, position)
);
create unique index viewing_works_one_lead on public.viewing_works(viewing_id) where is_lead;
create index viewing_works_work_idx on public.viewing_works(work_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  viewing_id uuid not null references public.viewings(id) on delete cascade,
  work_id uuid references public.works(id),
  type text not null check (type in ('opened','stood_at','looked_closer','kept','contact_email','contact_whatsapp')),
  seconds int check (seconds is null or seconds >= 0),
  created_at timestamptz not null default now()
);
create index events_viewing_idx on public.events(viewing_id);
create index events_work_idx on public.events(work_id);

create table public.call_requests (
  id uuid primary key default gen_random_uuid(),
  viewing_id uuid not null references public.viewings(id) on delete cascade,
  work_id uuid references public.works(id),
  phone text not null check (length(phone) between 7 and 30),
  preferred_time text not null check (preferred_time in ('morning','afternoon','evening')),
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
create index call_requests_viewing_idx on public.call_requests(viewing_id);
create index call_requests_work_idx on public.call_requests(work_id);

-- ---------- Helpers for the rules ----------

-- The signed-in person's gallery and staff record (null if not staff).
create or replace function private.my_gallery_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select gallery_id from public.staff where user_id = auth.uid()
$$;
create or replace function private.my_staff_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.staff where user_id = auth.uid()
$$;
grant usage on schema private to authenticated;
grant execute on function private.my_gallery_id(), private.my_staff_id(), private.new_token() to authenticated;

-- ---------- Row level security ----------

alter table public.galleries     enable row level security;
alter table public.staff         enable row level security;
alter table public.works         enable row level security;
alter table public.viewings      enable row level security;
alter table public.viewing_works enable row level security;
alter table public.events        enable row level security;
alter table public.call_requests enable row level security;

-- Not signed in: no access at all, belt and braces.
revoke all on public.galleries, public.staff, public.works, public.viewings,
  public.viewing_works, public.events, public.call_requests from anon;

-- Galleries: staff read their own.
create policy "staff read own gallery" on public.galleries
  for select to authenticated using (id = (select private.my_gallery_id()));

-- Staff: read colleagues in the same gallery; update only yourself.
create policy "staff read own gallery staff" on public.staff
  for select to authenticated using (gallery_id = (select private.my_gallery_id()));
create policy "staff update self" on public.staff
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and gallery_id = (select private.my_gallery_id()));

-- Works: read, add and edit within your gallery. No deleting (archive instead).
create policy "staff read works" on public.works
  for select to authenticated using (gallery_id = (select private.my_gallery_id()));
create policy "staff add works" on public.works
  for insert to authenticated with check (gallery_id = (select private.my_gallery_id()));
create policy "staff edit works" on public.works
  for update to authenticated
  using (gallery_id = (select private.my_gallery_id()))
  with check (gallery_id = (select private.my_gallery_id()));

-- Viewings: read and edit within your gallery; create only as yourself.
create policy "staff read viewings" on public.viewings
  for select to authenticated using (gallery_id = (select private.my_gallery_id()));
create policy "staff create viewings" on public.viewings
  for insert to authenticated
  with check (gallery_id = (select private.my_gallery_id()) and staff_id = (select private.my_staff_id()));
create policy "staff edit viewings" on public.viewings
  for update to authenticated
  using (gallery_id = (select private.my_gallery_id()))
  with check (gallery_id = (select private.my_gallery_id()));

-- Works in a viewing: both the viewing and the work must be your gallery's.
create policy "staff read viewing works" on public.viewing_works
  for select to authenticated using (
    exists (select 1 from public.viewings v where v.id = viewing_id and v.gallery_id = (select private.my_gallery_id())));
create policy "staff add viewing works" on public.viewing_works
  for insert to authenticated with check (
    exists (select 1 from public.viewings v where v.id = viewing_id and v.gallery_id = (select private.my_gallery_id()))
    and exists (select 1 from public.works w where w.id = work_id and w.gallery_id = (select private.my_gallery_id())));
create policy "staff edit viewing works" on public.viewing_works
  for update to authenticated
  using (exists (select 1 from public.viewings v where v.id = viewing_id and v.gallery_id = (select private.my_gallery_id())))
  with check (
    exists (select 1 from public.viewings v where v.id = viewing_id and v.gallery_id = (select private.my_gallery_id()))
    and exists (select 1 from public.works w where w.id = work_id and w.gallery_id = (select private.my_gallery_id())));
create policy "staff remove viewing works" on public.viewing_works
  for delete to authenticated using (
    exists (select 1 from public.viewings v where v.id = viewing_id and v.gallery_id = (select private.my_gallery_id())));

-- Activity and call requests: staff can read their gallery's. Only the
-- server (secret key) writes them.
create policy "staff read events" on public.events
  for select to authenticated using (
    exists (select 1 from public.viewings v where v.id = viewing_id and v.gallery_id = (select private.my_gallery_id())));
create policy "staff read call requests" on public.call_requests
  for select to authenticated using (
    exists (select 1 from public.viewings v where v.id = viewing_id and v.gallery_id = (select private.my_gallery_id())));

-- Keep updated_at honest.
create or replace function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger works_touch before update on public.works
  for each row execute function private.touch_updated_at();

-- ---------- Image storage ----------
-- A private bucket. Files live under <gallery id>/<work id>/<size>.jpg.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('works', 'works', false, 20971520, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "staff read own gallery images" on storage.objects
  for select to authenticated using (
    bucket_id = 'works' and (storage.foldername(name))[1] = (select private.my_gallery_id())::text);
create policy "staff upload own gallery images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'works' and (storage.foldername(name))[1] = (select private.my_gallery_id())::text);
create policy "staff replace own gallery images" on storage.objects
  for update to authenticated
  using (bucket_id = 'works' and (storage.foldername(name))[1] = (select private.my_gallery_id())::text)
  with check (bucket_id = 'works' and (storage.foldername(name))[1] = (select private.my_gallery_id())::text);
