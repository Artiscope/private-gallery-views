-- Checks the rules for a company's room choice (8 checks). Fails on purpose
-- at the end so everything is undone; the report is in the error.
do $test$
declare
  ga uuid := '00000000-0000-4000-a000-0000000000a9'; gb uuid := '00000000-0000-4000-a000-0000000000b9';
  ua uuid := '00000000-0000-4000-b000-0000000000a9';
  report text := ''; msg text; r record; rb record;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (ua, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rs-a@example.test', now(), now(), now());
  insert into public.galleries (id, name) values (ga, '[RS A]'), (gb, '[RS B]');
  insert into public.staff (gallery_id, user_id, name, email) values (ga, ua, '[A]', 'rs-a@example.test');
  select * into r from public.galleries where id = ga;
  report := report || format(E'\n%s a new company starts in the classic room: %s', case when r.room_style = 'classic' then 'PASS' else 'FAIL' end, r.room_style);

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform public.update_my_gallery('{"name":"[RS A]","room_style":"modern"}');
  perform set_config('role', 'postgres', true);
  select * into r from public.galleries where id = ga; select * into rb from public.galleries where id = gb;
  report := report || format(E'\n%s staff can choose the modern room for their own company: %s', case when r.room_style = 'modern' then 'PASS' else 'FAIL' end, r.room_style);
  report := report || format(E'\n%s another company is not changed: %s', case when rb.room_style = 'classic' then 'PASS' else 'FAIL' end, rb.room_style);

  perform set_config('role', 'authenticated', true);
  perform public.update_my_gallery('{"name":"[RS A renamed]"}');
  perform set_config('role', 'postgres', true);
  select * into r from public.galleries where id = ga;
  report := report || format(E'\n%s saving the name alone leaves the room as chosen: %s', case when r.room_style = 'modern' and r.name = '[RS A renamed]' then 'PASS' else 'FAIL' end, r.room_style);

  perform set_config('role', 'authenticated', true);
  begin perform public.update_my_gallery('{"name":"x","room_style":"palace"}'); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s an unknown room is refused: %s', case when msg = 'bad_room' then 'PASS' else 'FAIL' end, msg);
  begin perform public.update_my_gallery('{"name":"x","room_style":null}'); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s an empty room choice is refused: %s', case when msg = 'bad_room' then 'PASS' else 'FAIL' end, msg);
  perform set_config('role', 'postgres', true);
  begin update public.galleries set room_style = 'palace' where id = gb; msg := 'allowed';
  exception when others then msg := 'refused'; end;
  report := report || format(E'\n%s the database itself refuses an unknown room: %s', case when msg = 'refused' then 'PASS' else 'FAIL' end, msg);
  perform set_config('role', 'authenticated', true);
  perform public.update_my_gallery('{"name":"[RS A]","room_style":"classic"}');
  perform set_config('role', 'postgres', true);
  select * into r from public.galleries where id = ga;
  report := report || format(E'\n%s staff can go back to the classic room: %s', case when r.room_style = 'classic' then 'PASS' else 'FAIL' end, r.room_style);

  raise exception 'ROOM STYLE REPORT (all test data undone):%', report;
end
$test$;
