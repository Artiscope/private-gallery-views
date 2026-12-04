-- Checks picking a room for each view (7 checks). Fails on purpose at the
-- end so everything is undone; the report is in the error.
do $test$
declare
  ga uuid := '00000000-0000-4000-a000-0000000000c9';
  ua uuid := '00000000-0000-4000-b000-0000000000c9';
  wa uuid; vid uuid; report text := ''; msg text; r record;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (ua, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'vr-a@example.test', now(), now(), now());
  insert into public.galleries (id, name, state) values (ga, '[VR A]', 'live');
  insert into public.staff (gallery_id, user_id, name, email) values (ga, ua, '[A]', 'vr-a@example.test');
  insert into public.works (gallery_id, title, artist, year, medium, width_cm, height_cm) values (ga, '[W]', '[Artist]', '2026', '[Medium]', 100, 80) returning id into wa;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  select id into vid from public.create_viewing(jsonb_build_object('collector_name', '[Viewer 1]', 'work_ids', jsonb_build_array(wa), 'room_style', 'modern'));
  perform set_config('role', 'postgres', true);
  select * into r from public.viewings where id = vid;
  report := report || format(E'\n%s a view made with the modern room keeps it: %s', case when r.room_style = 'modern' then 'PASS' else 'FAIL' end, r.room_style);

  perform set_config('role', 'authenticated', true);
  select id into vid from public.create_viewing(jsonb_build_object('collector_name', '[Viewer 2]', 'work_ids', jsonb_build_array(wa), 'room_style', 'classic'));
  perform set_config('role', 'postgres', true);
  select * into r from public.viewings where id = vid;
  report := report || format(E'\n%s another view for the same company can be classic: %s', case when r.room_style = 'classic' then 'PASS' else 'FAIL' end, r.room_style);

  perform set_config('role', 'authenticated', true);
  select id into vid from public.create_viewing(jsonb_build_object('collector_name', '[Viewer 3]', 'work_ids', jsonb_build_array(wa)));
  perform set_config('role', 'postgres', true);
  select * into r from public.viewings where id = vid;
  report := report || format(E'\n%s a view made with no room picked is left to follow the company: %s', case when r.room_style is null then 'PASS' else 'FAIL' end, coalesce(r.room_style, 'none'));
  report := report || format(E'\n%s it still gets its works and its link', case when (select count(*) from public.viewing_works where viewing_id = vid) = 1 and length(r.token) >= 22 then 'PASS' else 'FAIL' end);

  perform set_config('role', 'authenticated', true);
  begin perform public.create_viewing(jsonb_build_object('collector_name', '[Viewer 4]', 'work_ids', jsonb_build_array(wa), 'room_style', 'palace')); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s an unknown room is refused: %s', case when msg = 'bad_room' then 'PASS' else 'FAIL' end, msg);
  begin perform public.create_viewing(jsonb_build_object('collector_name', '[Viewer 5]', 'work_ids', '[]'::jsonb, 'room_style', 'modern')); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s the older rules still hold (no works): %s', case when msg = 'no_works' then 'PASS' else 'FAIL' end, msg);
  select id into vid from public.create_viewing(jsonb_build_object('kind', 'show', 'exhibition_title', '[Show]', 'slug', 'vr-test-show-c9', 'work_ids', jsonb_build_array(wa), 'room_style', 'modern'));
  perform set_config('role', 'postgres', true);
  select * into r from public.viewings where id = vid;
  report := report || format(E'\n%s a public show can pick its room too: %s', case when r.kind = 'show' and r.room_style = 'modern' then 'PASS' else 'FAIL' end, r.room_style);

  raise exception 'VIEW ROOM REPORT (all test data undone):%', report;
end
$test$;
