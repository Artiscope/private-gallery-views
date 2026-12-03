-- Checks staff logins and taking a person off the staff (15 checks). Fails
-- on purpose at the end so everything is undone; the report is in the
-- error message.
do $test$
declare
  ga uuid := '00000000-0000-4000-a000-0000000000f1';
  gb uuid := '00000000-0000-4000-a000-0000000000f2';
  ua uuid := '00000000-0000-4000-b000-0000000000f1';   -- staff A1, can sign in
  uo uuid := '00000000-0000-4000-b000-0000000000f3';   -- the admin
  s1 uuid; s2 uuid; s3 uuid; sb uuid; so uuid; v1 uuid; v2 uuid;
  n int; j jsonb; report text := ''; msg text;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (ua, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sl-a1@example.test', now(), now(), now()),
         (uo, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sl-owner@example.test', now(), now(), now());
  insert into public.galleries (id, name) values (ga, '[SL A]'), (gb, '[SL B]');
  insert into public.owners (email, user_id) values ('sl-owner@example.test', uo);
  insert into public.staff (gallery_id, user_id, name, email) values (ga, ua, '[A1]', 'sl-a1@example.test') returning id into s1;
  insert into public.staff (gallery_id, name, email) values (ga, '[A2]', 'SL-A2@example.test') returning id into s2;
  insert into public.staff (gallery_id, name, email) values (ga, '[A3]', 'sl-a3@example.test') returning id into s3;
  insert into public.staff (gallery_id, name, email) values (gb, '[B1]', 'sl-b1@example.test') returning id into sb;
  insert into public.staff (gallery_id, name, email) values (gb, '[Admin as staff]', 'sl-owner@example.test') returning id into so;
  insert into public.viewings (gallery_id, staff_id, collector_name) values (ga, s1, '[Viewer 1]') returning id into v1;
  insert into public.viewings (gallery_id, staff_id, collector_name) values (ga, s3, '[Viewer 2]') returning id into v2;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  begin perform public.staff_login_details(s2, uo); msg := 'allowed';
  exception when insufficient_privilege then msg := 'refused'; end;
  report := report || format(E'\n%s a browser, even the admin''s, cannot ask for login details directly: %s', case when msg = 'refused' then 'PASS' else 'FAIL' end, msg);
  begin perform public.staff_remove(s2, null, uo); msg := 'allowed';
  exception when insufficient_privilege then msg := 'refused'; end;
  report := report || format(E'\n%s nor take a person off directly: %s', case when msg = 'refused' then 'PASS' else 'FAIL' end, msg);

  perform set_config('role', 'service_role', true);
  begin perform public.staff_login_details(s2, ua); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s the server refuses when the person asking is staff: %s', case when msg = 'owners_only' then 'PASS' else 'FAIL' end, msg);
  begin perform public.staff_remove(s2, null, ua); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s and refuses staff taking a colleague off: %s', case when msg = 'owners_only' then 'PASS' else 'FAIL' end, msg);

  j := public.staff_login_details(s2, uo);
  report := report || format(E'\n%s details for someone with no login: %s', case when j->>'email' = 'sl-a2@example.test' and j->>'user_id' is null and j->>'existing_user_id' is null and not (j->>'belongs_to_admin')::boolean then 'PASS' else 'FAIL' end, j->>'email');
  j := public.staff_login_details(so, uo);
  report := report || format(E'\n%s a staff entry with an admin''s email is flagged, so the admin''s login is never touched', case when (j->>'belongs_to_admin')::boolean then 'PASS' else 'FAIL' end);

  begin perform public.staff_login_record(s2, ua, uo); msg := 'allowed';
  exception when unique_violation then msg := 'refused'; end;
  report := report || format(E'\n%s a login already used by a colleague cannot be recorded twice: %s', case when msg = 'refused' then 'PASS' else 'FAIL' end, msg);

  begin perform public.staff_remove(s1, sb, uo); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s views cannot be handed to someone in another company: %s', case when msg = 'bad_colleague' then 'PASS' else 'FAIL' end, msg);
  begin perform public.staff_remove(s1, s1, uo); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s nor to the person being taken off: %s', case when msg = 'bad_colleague' then 'PASS' else 'FAIL' end, msg);

  j := public.staff_remove(s1, s2, uo);
  select count(*) into n from public.viewings where id = v1 and staff_id = s2 and closed_at is null;
  report := report || format(E'\n%s handed to a colleague: the view moves and stays open (%s moved)', case when n = 1 and (j->>'moved')::int = 1 then 'PASS' else 'FAIL' end, j->>'moved');
  select count(*) into n from public.staff where id = s1;
  report := report || format(E'\n%s the person is gone from the staff and their login is listed to be removed', case when n = 0 and j->>'user_id' = ua::text then 'PASS' else 'FAIL' end);

  j := public.staff_remove(s3, null, uo);
  select count(*) into n from public.viewings where id = v2 and closed_at is not null and staff_id = s3;
  report := report || format(E'\n%s handed to nobody: their open view is closed (%s closed)', case when n = 1 and (j->>'closed')::int = 1 then 'PASS' else 'FAIL' end, j->>'closed');
  select count(*) into n from public.staff where id = s3 and stopped_at is not null and user_id is null;
  report := report || format(E'\n%s their name stays on record for the closed view, marked as stopped, with no login', case when n = 1 then 'PASS' else 'FAIL' end);
  begin perform public.staff_login_details(s3, uo); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s a stopped person cannot be given a login again: %s', case when msg = 'not_found' then 'PASS' else 'FAIL' end, msg);

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  select salespeople into n from public.admin_company_list() where id = ga;
  report := report || format(E'\n%s the companies list counts only current staff: %s', case when n = 1 then 'PASS' else 'FAIL' end, n);

  perform set_config('role', 'postgres', true);
  raise exception 'STAFF LOGINS REPORT (all test data undone):%', report;
end
$test$;
