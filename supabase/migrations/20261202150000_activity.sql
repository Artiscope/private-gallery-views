-- Stage 7: activity.
-- 1. A new activity type, "shortlist_sent" (approved by the owner).
-- 2. Remember when the "first opened" email went, so it is only sent once.
-- 3. A clear-out for old activity. It is NOT scheduled yet: the owner is
--    still to confirm how long to keep activity (brief: 12 months).

alter table public.events drop constraint if exists events_type_check;
alter table public.events add constraint events_type_check check (type in
  ('opened','stood_at','looked_closer','kept','contact_email','contact_whatsapp','shortlist_sent'));
alter table public.events add constraint events_seconds_cap check (seconds is null or seconds <= 3600);
create index if not exists events_viewing_type_idx on public.events(viewing_id, type);

alter table public.viewings add column if not exists first_open_emailed_at timestamptz;

-- Deletes activity and call requests older than the given number of months.
-- Only the database owner can run it (not staff, not visitors).
create or replace function private.delete_old_activity(months int)
returns table (events_deleted bigint, call_requests_deleted bigint)
language plpgsql security definer set search_path = '' as $$
declare e bigint; c bigint;
begin
  if months is null or months < 1 then raise exception 'months must be at least 1'; end if;
  delete from public.events where created_at < now() - make_interval(months => months);
  get diagnostics e = row_count;
  delete from public.call_requests where created_at < now() - make_interval(months => months);
  get diagnostics c = row_count;
  return query select e, c;
end $$;
revoke all on function private.delete_old_activity(int) from public, anon, authenticated;
