-- Security rules test. Creates two test galleries, acts as different people,
-- records what each could and could not do, then deliberately fails at the
-- end so that EVERYTHING is undone. The report is in the error message.
-- Each line reads: PASS or FAIL, what was tried, and what happened.
do $test$
declare
  ga uuid := '00000000-0000-4000-a000-00000000000a';
  gb uuid := '00000000-0000-4000-a000-00000000000b';
  ua uuid := '00000000-0000-4000-b000-00000000000a';   -- salesperson in gallery A
  ua2 uuid := '00000000-0000-4000-b000-0000000000a2';  -- colleague in gallery A
  ub uuid := '00000000-0000-4000-b000-00000000000b';   -- salesperson in gallery B
  ux uuid := '00000000-0000-4000-b000-0000000000ff';   -- signed in, not staff
  sa uuid; sa2 uuid; sb uuid;
  wa uuid; wb uuid; va uuid; vb uuid;
  n int;
  report text := '';

begin
  -- ---------- Test data (all undone at the end) ----------
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (ua, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff-a@example.test', now(), now(), now()),
         (ua2,'00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff-a2@example.test', now(), now(), now()),
         (ub, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff-b@example.test', now(), now(), now()),
         (ux, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stranger@example.test', now(), now(), now());
  insert into public.galleries (id, name) values (ga, '[Test gallery A]'), (gb, '[Test gallery B]');
  insert into public.staff (gallery_id, user_id, name, email) values (ga, ua, '[Staff A]', 'staff-a@example.test') returning id into sa;
  insert into public.staff (gallery_id, user_id, name, email) values (ga, ua2, '[Staff A2]', 'staff-a2@example.test') returning id into sa2;
  insert into public.staff (gallery_id, user_id, name, email) values (gb, ub, '[Staff B]', 'staff-b@example.test') returning id into sb;
  insert into public.works (gallery_id, title, artist, width_cm, height_cm) values (ga, '[A work]', '[Artist]', 50, 60) returning id into wa;
  insert into public.works (gallery_id, title, artist, width_cm, height_cm) values (ga, '[A work 2]', '[Artist]', 50, 60);
  insert into public.works (gallery_id, title, artist, width_cm, height_cm) values (gb, '[B work]', '[Artist]', 50, 60) returning id into wb;
  insert into public.viewings (gallery_id, staff_id, collector_name) values (ga, sa, '[Collector A]') returning id into va;
  insert into public.viewings (gallery_id, staff_id, collector_name) values (gb, sb, '[Collector B]') returning id into vb;
  insert into public.viewing_works (viewing_id, work_id, position, is_lead) values (va, wa, 1, true), (vb, wb, 1, true);
  insert into public.call_requests (viewing_id, phone, preferred_time) values (va, '07700 900001', 'morning'), (vb, '07700 900002', 'evening');
  insert into public.events (viewing_id, type) values (va, 'opened'), (vb, 'opened');

  -- ---------- Not signed in (anon) ----------
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  declare t text; begin
    foreach t in array array['galleries','staff','works','viewings','viewing_works','events','call_requests'] loop
      begin
        execute format('select count(*) from public.%I', t) into n;
        report := report || format(E'\n%s anon reads %s: saw %s rows', case when n = 0 then 'PASS' else 'FAIL' end, t, n);
      exception when insufficient_privilege then
        report := report || format(E'\nPASS anon reads %s: refused', t);
      end;
    end loop;
  end;
  begin
    insert into public.call_requests (viewing_id, phone, preferred_time) values (va, '07700 900003', 'morning');
    report := report || E'\nFAIL anon writes a call request directly: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS anon writes a call request directly: refused';
  end;
  begin
    select count(*) into n from storage.objects where bucket_id = 'works';
    report := report || format(E'\n%s anon lists stored images: saw %s', case when n = 0 then 'PASS' else 'FAIL' end, n);
  exception when insufficient_privilege then report := report || E'\nPASS anon lists stored images: refused';
  end;

  -- ---------- Salesperson in gallery A ----------
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);

  select count(*) into n from public.galleries;
  report := report || format(E'\n%s A sees galleries: %s (expect 1)', case when n = 1 then 'PASS' else 'FAIL' end, n);
  select count(*) into n from public.works where gallery_id = gb;
  report := report || format(E'\n%s A sees B''s works: %s (expect 0)', case when n = 0 then 'PASS' else 'FAIL' end, n);
  select count(*) into n from public.works;
  report := report || format(E'\n%s A sees own works: %s (expect 2)', case when n = 2 then 'PASS' else 'FAIL' end, n);
  select count(*) into n from public.viewings;
  report := report || format(E'\n%s A sees viewings: %s (expect 1)', case when n = 1 then 'PASS' else 'FAIL' end, n);
  select count(*) into n from public.viewing_works;
  report := report || format(E'\n%s A sees viewing works: %s (expect 1)', case when n = 1 then 'PASS' else 'FAIL' end, n);
  select count(*) into n from public.call_requests;
  report := report || format(E'\n%s A sees call requests: %s (expect 1)', case when n = 1 then 'PASS' else 'FAIL' end, n);
  select count(*) into n from public.events;
  report := report || format(E'\n%s A sees activity: %s (expect 1)', case when n = 1 then 'PASS' else 'FAIL' end, n);
  select count(*) into n from public.staff;
  report := report || format(E'\n%s A sees staff: %s (expect 2, own gallery)', case when n = 2 then 'PASS' else 'FAIL' end, n);

  begin
    insert into public.works (gallery_id, title, artist, width_cm, height_cm) values (gb, '[Sneaky]', '[X]', 10, 10);
    report := report || E'\nFAIL A adds a work to gallery B: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS A adds a work to gallery B: refused';
  end;
  update public.works set title = '[Changed]' where id = wb;
  get diagnostics n = row_count;
  report := report || format(E'\n%s A edits B''s work: %s rows changed', case when n = 0 then 'PASS' else 'FAIL' end, n);
  begin
    update public.works set gallery_id = gb where id = wa;
    get diagnostics n = row_count;
    report := report || format(E'\n%s A moves own work into gallery B: %s rows', case when n = 0 then 'PASS' else 'FAIL' end, n);
  exception when insufficient_privilege then report := report || E'\nPASS A moves own work into gallery B: refused';
  end;
  delete from public.works where id = wa;
  get diagnostics n = row_count;
  report := report || format(E'\n%s A deletes a work (archive only): %s rows', case when n = 0 then 'PASS' else 'FAIL' end, n);
  begin
    insert into public.viewings (gallery_id, staff_id, collector_name) values (gb, sb, '[Sneaky]');
    report := report || E'\nFAIL A creates a viewing in gallery B: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS A creates a viewing in gallery B: refused';
  end;
  begin
    insert into public.viewings (gallery_id, staff_id, collector_name) values (ga, sa2, '[Pretend colleague]');
    report := report || E'\nFAIL A creates a viewing as a colleague: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS A creates a viewing as a colleague: refused';
  end;
  begin
    insert into public.viewings (gallery_id, staff_id, collector_name) values (ga, sa, '[Own viewing]');
    report := report || E'\nPASS A creates own viewing: allowed';
  exception when others then report := report || E'\nFAIL A creates own viewing: ' || sqlerrm;
  end;
  begin
    insert into public.viewing_works (viewing_id, work_id, position) values (va, wb, 2);
    report := report || E'\nFAIL A puts B''s work in own viewing: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS A puts B''s work in own viewing: refused';
  end;
  begin
    insert into public.viewing_works (viewing_id, work_id, position) values (vb, wa, 2);
    report := report || E'\nFAIL A adds to B''s viewing: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS A adds to B''s viewing: refused';
  end;
  update public.viewings set closed_at = now() where id = vb;
  get diagnostics n = row_count;
  report := report || format(E'\n%s A closes B''s viewing: %s rows', case when n = 0 then 'PASS' else 'FAIL' end, n);
  begin
    insert into public.call_requests (viewing_id, phone, preferred_time) values (va, '07700 900004', 'morning');
    report := report || E'\nFAIL A writes a call request directly: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS A writes a call request directly: refused';
  end;
  begin
    insert into public.events (viewing_id, type) values (va, 'opened');
    report := report || E'\nFAIL A writes activity directly: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS A writes activity directly: refused';
  end;
  begin
    update public.staff set gallery_id = gb where user_id = ua;
    get diagnostics n = row_count;
    report := report || format(E'\n%s A moves self to gallery B: %s rows', case when n = 0 then 'PASS' else 'FAIL' end, n);
  exception when insufficient_privilege then report := report || E'\nPASS A moves self to gallery B: refused';
  end;
  update public.staff set phone = '07700 900099' where user_id = ua2;
  get diagnostics n = row_count;
  report := report || format(E'\n%s A edits a colleague''s details: %s rows', case when n = 0 then 'PASS' else 'FAIL' end, n);
  begin
    insert into public.staff (gallery_id, user_id, name, email) values (ga, ux, '[Added]', 'x@example.test');
    report := report || E'\nFAIL A adds a new staff member: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS A adds a new staff member: refused';
  end;
  begin
    insert into storage.objects (bucket_id, name, owner) values ('works', gb::text || '/x/thumb.jpg', ua);
    report := report || E'\nFAIL A uploads into gallery B''s images: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS A uploads into gallery B''s images: refused';
  end;

  -- ---------- Salesperson in gallery B ----------
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  select count(*) into n from public.works;
  report := report || format(E'\n%s B sees works: %s (expect 1)', case when n = 1 then 'PASS' else 'FAIL' end, n);
  select count(*) into n from public.call_requests;
  report := report || format(E'\n%s B sees call requests: %s (expect 1)', case when n = 1 then 'PASS' else 'FAIL' end, n);
  select count(*) into n from public.viewings where id = va;
  report := report || format(E'\n%s B sees A''s viewing: %s (expect 0)', case when n = 0 then 'PASS' else 'FAIL' end, n);

  -- ---------- Signed in, but not staff ----------
  perform set_config('request.jwt.claims', json_build_object('sub', ux, 'role', 'authenticated')::text, true);
  select (select count(*) from public.works) + (select count(*) from public.viewings) + (select count(*) from public.galleries)
       + (select count(*) from public.call_requests) + (select count(*) from public.staff) into n;
  report := report || format(E'\n%s Non-staff sign-in sees anything: %s rows (expect 0)', case when n = 0 then 'PASS' else 'FAIL' end, n);
  begin
    insert into public.viewings (gallery_id, staff_id, collector_name) values (ga, sa, '[Sneaky]');
    report := report || E'\nFAIL Non-staff creates a viewing: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS Non-staff creates a viewing: refused';
  end;

  perform set_config('role', 'postgres', true);
  raise exception 'SECURITY REPORT (all test data undone):%', report;
end
$test$;
