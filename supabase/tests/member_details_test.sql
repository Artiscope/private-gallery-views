-- Checks changing a member's details (12 checks). Fails on purpose at the
-- end so everything is undone; the report is in the error message.
do $test$
declare
  ga uuid := '00000000-0000-4000-a000-0000000000d1';
  gb uuid := '00000000-0000-4000-a000-0000000000d2';
  ua uuid := '00000000-0000-4000-b000-0000000000d1';   -- member A1
  ub uuid := '00000000-0000-4000-b000-0000000000d2';   -- member A2
  uo uuid := '00000000-0000-4000-b000-0000000000d3';   -- the admin
  s1 uuid; s2 uuid;
  n int; j jsonb; report text := ''; msg text; r record;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (ua, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'md-a1@example.test', now(), now(), now()),
         (ub, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'md-a2@example.test', now(), now(), now()),
         (uo, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'md-owner@example.test', now(), now(), now());
  insert into public.galleries (id, name) values (ga, '[MD A]'), (gb, '[MD B]');
  insert into public.owners (email, user_id) values ('md-owner@example.test', uo);
  insert into public.staff (gallery_id, user_id, name, email, phone, must_change_password) values (ga, ua, '[A1]', 'md-a1@example.test', '[phone]', true) returning id into s1;
  insert into public.staff (gallery_id, user_id, name, email) values (ga, ub, '[A2]', 'md-a2@example.test') returning id into s2;

  -- As member A1, in the browser.
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);

  update public.staff set name = '[A1 renamed]' where user_id = ua;
  select count(*) into n from public.staff where id = s1 and name = '[A1 renamed]';
  report := report || format(E'\n%s a member can change their own name', case when n = 1 then 'PASS' else 'FAIL' end);

  update public.staff set must_change_password = false where user_id = ua;
  select count(*) into n from public.staff where id = s1 and not must_change_password;
  report := report || format(E'\n%s and can clear "choose your own password" once done', case when n = 1 then 'PASS' else 'FAIL' end);

  begin update public.staff set email = 'md-new@example.test' where user_id = ua; msg := 'allowed';
  exception when insufficient_privilege then msg := 'refused'; end;
  report := report || format(E'\n%s but cannot change their own sign-in email: %s', case when msg = 'refused' then 'PASS' else 'FAIL' end, msg);
  begin update public.staff set phone = '[other]' where user_id = ua; msg := 'allowed';
  exception when insufficient_privilege then msg := 'refused'; end;
  report := report || format(E'\n%s nor their phone number: %s', case when msg = 'refused' then 'PASS' else 'FAIL' end, msg);
  begin update public.staff set gallery_id = gb where user_id = ua; msg := 'allowed';
  exception when insufficient_privilege or check_violation then msg := 'refused';
            when others then msg := 'refused (' || sqlerrm || ')'; end;
  report := report || format(E'\n%s nor move to another company: %s', case when msg like 'refused%' then 'PASS' else 'FAIL' end, msg);
  begin update public.staff set name = '   ' where user_id = ua; msg := 'allowed';
  exception when others then msg := 'refused'; end;
  report := report || format(E'\n%s nor leave their name empty: %s', case when msg = 'refused' then 'PASS' else 'FAIL' end, msg);

  update public.staff set name = '[changed by A1]' where id = s2;
  select count(*) into n from public.staff where id = s2 and name = '[A2]';
  report := report || format(E'\n%s a member cannot rename a colleague', case when n = 1 then 'PASS' else 'FAIL' end);

  -- Even the admin's browser cannot call the server's helpers.
  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  begin perform public.staff_details_save(s2, '[x]', 'md-x@example.test', null, uo); msg := 'allowed';
  exception when insufficient_privilege then msg := 'refused'; end;
  report := report || format(E'\n%s a browser cannot change details directly, even the admin''s: %s', case when msg = 'refused' then 'PASS' else 'FAIL' end, msg);

  -- As the server.
  perform set_config('role', 'service_role', true);
  perform set_config('request.jwt.claims', '{}', true);
  begin perform public.staff_details_check(s2, 'md-x@example.test', ua); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s the server refuses when the person asking is a member: %s', case when msg = 'owners_only' then 'PASS' else 'FAIL' end, msg);
  begin perform public.staff_details_check(s2, 'MD-A1@example.test', uo); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s a colleague''s email cannot be given to someone else: %s', case when msg = 'email_taken' then 'PASS' else 'FAIL' end, msg);
  begin perform public.staff_details_check(s2, 'md-owner@example.test', uo); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s nor the admin''s email: %s', case when msg = 'belongs_to_admin' then 'PASS' else 'FAIL' end, msg);

  j := public.staff_details_check(s2, 'MD-Moved@example.test', uo);
  perform public.staff_details_save(s2, '  [A2 renamed] ', 'MD-Moved@example.test', '', uo);
  select * into r from public.staff where id = s2;
  report := report || format(E'\n%s the admin changes name, email and phone together: %s', case when (j->>'email_changes')::boolean and j->>'user_id' = ub::text
    and r.name = '[A2 renamed]' and r.email = 'md-moved@example.test' and r.phone is null then 'PASS' else 'FAIL' end, r.email);

  raise exception 'REPORT%', report;
end $test$;
