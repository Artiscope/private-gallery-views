-- "See it in your own room": a viewer puts a work on a photo of their own
-- wall. The photo never leaves their device, so nothing about it is stored.
-- 1. A switch per company, off by default (the admin sets it).
-- 2. One new kind of activity, "own_room": that a viewer tried a work this
--    way. It carries the work and the time, never a picture.
alter table public.galleries add column if not exists allow_own_room boolean not null default false;

alter table public.events drop constraint if exists events_type_check;
alter table public.events add constraint events_type_check check (type in
  ('opened','stood_at','looked_closer','kept','contact_email','contact_whatsapp','shortlist_sent','own_room'));
