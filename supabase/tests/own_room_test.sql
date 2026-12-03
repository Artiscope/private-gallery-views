-- Checks the rules for "See it in your own room" (5 checks). Fails on
-- purpose at the end so everything is undone; the report is in the error.
do $test$
declare
  ga uuid := '00000000-0000-4000-a000-0000000000a8';
  ua uuid := '00000000-0000-4000-b000-0000000000a8';
  sa uuid; wa uuid; va uuid; n int;
  report text := ''; msg text; r record;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (ua, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'or-a@example.test', now(), now(), now());
  insert into public.galleries (id, name) values (ga, '[OR A]');
  insert into public.staff (gallery_id, user_id, name, email) values (ga, ua, '[A]', 'or-a@example.test') returning id into sa;
  select * into r from public.galleries where id = ga;
  report := report || format(E'\n%s a new company starts with their own room switched off', case when r.allow_own_room = false then 'PASS' else 'FAIL' end);

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform public.update_my_gallery('{"name":"[OR A]","allow_own_room":true}');
  begin update public.galleries set allow_own_room = true where id = ga; get diagnostics n = row_count; msg := n::text;
  exception when others then msg := 'refused'; end;
  perform set_config('role', 'postgres', true);
  select * into r from public.galleries where id = ga;
  report := report || format(E'\n%s staff cannot switch it on themselves (rows changed: %s)', case when r.allow_own_room = false then 'PASS' else 'FAIL' end, msg);

  insert into public.works (gallery_id, title, artist, year, medium, width_cm, height_cm) values (ga, '[W]', '[Artist]', '2026', '[Medium]', 100, 80) returning id into wa;
  insert into public.viewings (gallery_id, staff_id, kind, collector_name, ends_at) values (ga, sa, 'private', '[Viewer]', now() + interval '7 days') returning id into va;
  begin insert into public.events (viewing_id, work_id, type) values (va, wa, 'own_room'); msg := 'saved';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s the new activity type is accepted: %s', case when msg = 'saved' then 'PASS' else 'FAIL' end, msg);
  begin insert into public.events (viewing_id, work_id, type) values (va, wa, 'own_room_photo'); msg := 'saved';
  exception when others then msg := 'refused'; end;
  report := report || format(E'\n%s an unknown activity type is still refused: %s', case when msg = 'refused' then 'PASS' else 'FAIL' end, msg);

  perform set_config('role', 'authenticated', true);
  select count(*) into n from public.events where viewing_id = va and type = 'own_room';
  perform set_config('role', 'postgres', true);
  report := report || format(E'\n%s the staff member who made the view can see it: %s', case when n = 1 then 'PASS' else 'FAIL' end, n);

  raise exception 'OWN ROOM REPORT (all test data undone):%', report;
end
$test$;
