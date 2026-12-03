-- Checks removing artworks (staff) and removing a company (admin). Like the
-- other tests it makes pretend companies and people, acts as each, and
-- fails on purpose at the end so that EVERYTHING is undone. The report is
-- in the error message. (20 checks.)
do $test$
declare
  ga uuid := '00000000-0000-4000-a000-0000000000d1';
  gb uuid := '00000000-0000-4000-a000-0000000000d2';
  ua uuid := '00000000-0000-4000-b000-0000000000d1';   -- staff in company A
  ub uuid := '00000000-0000-4000-b000-0000000000d2';   -- staff in company B
  uo uuid := '00000000-0000-4000-b000-0000000000d3';   -- the admin (on the owner list)
  sa uuid; sb uuid; wa1 uuid; wa2 uuid; wb uuid; va uuid; va2 uuid;
  n int; j jsonb; report text := ''; ok boolean; msg text;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (ua, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rem-a@example.test', now(), now(), now()),
         (ub, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rem-b@example.test', now(), now(), now()),
         (uo, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rem-owner@example.test', now(), now(), now());
  insert into public.galleries (id, name) values (ga, '[Rem A]'), (gb, '[Rem B]');
  insert into public.staff (gallery_id, user_id, name, email) values (ga, ua, '[A]', 'rem-a@example.test') returning id into sa;
  insert into public.staff (gallery_id, user_id, name, email) values (gb, ub, '[B]', 'rem-b@example.test') returning id into sb;
  insert into public.owners (email, user_id) values ('rem-owner@example.test', uo);
  insert into public.works (gallery_id, title, artist, width_cm, height_cm, image_thumb, image_large) values (ga, '[One]', '[A]', 50, 50, 'a/one/thumb.jpg', 'a/one/large.jpg') returning id into wa1;
  insert into public.works (gallery_id, title, artist, width_cm, height_cm) values (ga, '[Two]', '[A]', 50, 50) returning id into wa2;
  insert into public.works (gallery_id, title, artist, width_cm, height_cm) values (gb, '[B work]', '[B]', 50, 50) returning id into wb;
  insert into public.viewings (gallery_id, staff_id, collector_name) values (ga, sa, '[Viewer]') returning id into va;
  insert into public.viewings (gallery_id, staff_id, collector_name) values (ga, sa, '[Viewer 2]') returning id into va2;
  insert into public.viewing_works (viewing_id, work_id, position, is_lead) values (va, wa1, 1, true), (va, wa2, 2, false), (va2, wa1, 1, true);
  insert into public.events (viewing_id, work_id, type) values (va, wa1, 'kept'), (va, wa2, 'kept'), (va, null, 'opened');
  insert into public.call_requests (viewing_id, work_id, phone, preferred_time) values (va, wa1, '+44 20 0000 0000', 'morning');

  ok := (select protected from public.galleries where name = 'Grove Gallery');
  report := report || format(E'\n%s Grove Gallery is protected', case when ok then 'PASS' else 'FAIL' end);

  -- ----- artworks -----
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin
    perform public.remove_works(array[wa1]);
    report := report || E'\nFAIL visitor removes a work: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS visitor removes a work: refused';
  end;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  j := public.remove_works(array[wa1]);
  perform set_config('role', 'postgres', true);
  select count(*) into n from public.works where id = wa1;
  report := report || format(E'\n%s staff of company B removes company A''s work: %s removed, work still there (%s)', case when (j->>'removed')::int = 0 and n = 1 then 'PASS' else 'FAIL' end, j->>'removed', n);

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  j := public.remove_works(array[wa1, wb]);
  perform set_config('role', 'postgres', true);
  report := report || format(E'\n%s staff of company A removes their own work and tries one of B''s: %s removed', case when (j->>'removed')::int = 1 then 'PASS' else 'FAIL' end, j->>'removed');
  select count(*) into n from public.works where id in (wa1, wb);
  report := report || format(E'\n%s their own work is gone and B''s is untouched: %s left', case when n = 1 and exists (select 1 from public.works where id = wb) then 'PASS' else 'FAIL' end, n);
  report := report || format(E'\n%s the picture files to clear away are handed back: %s', case when j->'paths' = '["a/one/thumb.jpg", "a/one/large.jpg"]'::jsonb then 'PASS' else 'FAIL' end, j->>'paths');
  select count(*) into n from public.viewing_works where viewing_id = va and work_id = wa2 and is_lead;
  report := report || format(E'\n%s in a view that had two works, the other work takes the main wall: %s', case when n = 1 then 'PASS' else 'FAIL' end, n);
  ok := (select closed_at is not null from public.viewings where id = va2) and (select closed_at is null from public.viewings where id = va);
  report := report || format(E'\n%s a view left with no works is closed, the other stays open (%s closed)', case when ok and (j->>'views_closed')::int = 1 then 'PASS' else 'FAIL' end, j->>'views_closed');
  select count(*) into n from public.events where viewing_id = va;
  report := report || format(E'\n%s activity about the removed work is gone, the rest is kept: %s left', case when n = 2 then 'PASS' else 'FAIL' end, n);
  select count(*) into n from public.call_requests where viewing_id = va and work_id is null;
  report := report || format(E'\n%s a call request about the removed work is kept, without the work: %s', case when n = 1 then 'PASS' else 'FAIL' end, n);

  -- ----- a company -----
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  begin
    perform public.remove_company_data(ga, '[Rem A]', ua);
    report := report || E'\nFAIL staff run the company removal directly: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS staff run the company removal directly: refused';
  end;
  begin
    perform public.admin_company_removal_summary(ga);
    report := report || E'\nFAIL staff ask what a removal would take away: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS staff ask what a removal would take away: refused';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  begin
    perform public.remove_company_data(ga, '[Rem A]', uo);
    report := report || E'\nFAIL even an admin login cannot run the removal without the server: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS even an admin login cannot run the removal without the server: refused';
  end;
  j := public.admin_company_removal_summary(ga);
  report := report || format(E'\n%s admin sees what would go: %s works, %s private views, %s staff', case when (j->>'works')::int = 1 and (j->>'views')::int = 2 and (j->>'staff')::int = 1 then 'PASS' else 'FAIL' end, j->>'works', j->>'views', j->>'staff');

  -- From here on, as the server.
  perform set_config('role', 'service_role', true);
  begin perform public.remove_company_data(ga, '[Rem A]', ua); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s the server refuses when the person asking is staff, not an admin: %s', case when msg = 'owners_only' then 'PASS' else 'FAIL' end, msg);
  begin perform public.remove_company_data(ga, '[Rem A]', uo); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s a company that is not paused cannot be removed: %s', case when msg = 'not_paused' then 'PASS' else 'FAIL' end, msg);
  update public.galleries set state = 'paused' where id in (ga, gb);
  begin perform public.remove_company_data(ga, '[Rem B]', uo); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s the wrong name typed: %s', case when msg = 'name_mismatch' then 'PASS' else 'FAIL' end, msg);
  update public.galleries set protected = true where id = gb;
  begin perform public.remove_company_data(gb, '[Rem B]', uo); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s a protected company cannot be removed: %s', case when msg = 'protected' then 'PASS' else 'FAIL' end, msg);

  j := public.remove_company_data(ga, ' [rem a] ', uo);
  select (select count(*) from public.galleries where id = ga) + (select count(*) from public.works where gallery_id = ga)
       + (select count(*) from public.staff where gallery_id = ga) + (select count(*) from public.viewings where gallery_id = ga) into n;
  report := report || format(E'\n%s paused, right name, admin asking: the company and everything in it is gone (%s left), its staff login is listed to be removed too', case when n = 0 and j->'user_ids' = to_jsonb(array[ua]) then 'PASS' else 'FAIL' end, n);
  select (select count(*) from public.galleries where id = gb) + (select count(*) from public.works where id = wb) + (select count(*) from public.staff where id = sb) into n;
  report := report || format(E'\n%s the other company is whole: %s of 3', case when n = 3 then 'PASS' else 'FAIL' end, n);

  perform set_config('role', 'postgres', true);
  raise exception 'REMOVALS REPORT (all test data undone):%', report;
end
$test$;
