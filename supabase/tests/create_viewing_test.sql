-- Checks the one-step "create a private view" function. Like
-- security_test.sql, it fails on purpose at the end so nothing is kept.
-- (8 checks; run in the Supabase SQL editor or through the MCP tools.)
do $test$
declare
  ga uuid := '00000000-0000-4000-a000-00000000000a';
  gb uuid := '00000000-0000-4000-a000-00000000000b';
  ua uuid := '00000000-0000-4000-b000-00000000000a';
  ub uuid := '00000000-0000-4000-b000-00000000000b';
  wa uuid; wb uuid; n int; report text := ''; r record;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (ua, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'cv-a@example.test', now(), now(), now()),
         (ub, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'cv-b@example.test', now(), now(), now());
  insert into public.galleries (id, name) values (ga, '[CV A]'), (gb, '[CV B]');
  insert into public.staff (gallery_id, user_id, name, email) values (ga, ua, '[A]', 'cv-a@example.test'), (gb, ub, '[B]', 'cv-b@example.test');
  insert into public.works (gallery_id, title, artist, width_cm, height_cm) values (ga, '[A]', '[A]', 50, 50) returning id into wa;
  insert into public.works (gallery_id, title, artist, width_cm, height_cm) values (gb, '[B]', '[B]', 50, 50) returning id into wb;

  perform set_config('role', 'anon', true);
  begin
    perform public.create_viewing(jsonb_build_object('collector_name','x','work_ids',jsonb_build_array(wa)));
    report := report || E'\nFAIL anon creates a viewing: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS anon creates a viewing: refused';
  end;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  begin
    perform public.create_viewing(jsonb_build_object('collector_name','x','work_ids',jsonb_build_array(wb)));
    report := report || E'\nFAIL A creates a viewing with B''s work: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS A creates a viewing with B''s work: refused (nothing saved)';
  end;
  select count(*) into n from public.viewings;
  report := report || format(E'\n%s no half-made viewing left behind: %s', case when n = 0 then 'PASS' else 'FAIL' end, n);
  begin
    perform public.create_viewing(jsonb_build_object('collector_name','','work_ids',jsonb_build_array(wa)));
    report := report || E'\nFAIL viewing without a collector name: allowed';
  exception when others then report := report || E'\nPASS viewing without a collector name: refused';
  end;
  begin
    perform public.create_viewing(jsonb_build_object('collector_name','x','work_ids',jsonb_build_array(wa),'ends_at','2020-01-01T00:00:00Z'));
    report := report || E'\nFAIL viewing ending in the past: allowed';
  exception when others then report := report || E'\nPASS viewing ending in the past: refused';
  end;
  select * into r from public.create_viewing(jsonb_build_object('collector_name','[Collector]','work_ids',jsonb_build_array(wa)));
  report := report || format(E'\n%s A creates own viewing: token %s characters', case when length(r.token) >= 22 then 'PASS' else 'FAIL' end, length(r.token));
  select count(*) into n from public.viewing_works where viewing_id = r.id and is_lead;
  report := report || format(E'\n%s it has exactly one lead work: %s', case when n = 1 then 'PASS' else 'FAIL' end, n);

  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  select count(*) into n from public.viewings where id = r.id;
  report := report || format(E'\n%s B sees A''s new viewing: %s', case when n = 0 then 'PASS' else 'FAIL' end, n);

  perform set_config('role', 'postgres', true);
  raise exception 'CREATE VIEWING REPORT (all test data undone):%', report;
end
$test$;
