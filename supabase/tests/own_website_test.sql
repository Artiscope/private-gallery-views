-- Checks the rules for a company's own website page (7 checks). Fails on
-- purpose at the end so everything is undone; the report is in the error.
do $test$
declare
  ga uuid := '00000000-0000-4000-a000-0000000000a7';
  ua uuid := '00000000-0000-4000-b000-0000000000a7';
  report text := ''; msg text; r record;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (ua, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ow-a@example.test', now(), now(), now());
  insert into public.galleries (id, name) values (ga, '[OW A]');
  insert into public.staff (gallery_id, user_id, name, email) values (ga, ua, '[A]', 'ow-a@example.test');
  select * into r from public.galleries where id = ga;
  report := report || format(E'\n%s a new company starts with its own website switched off', case when not r.allow_own_website and r.website_page_url is null then 'PASS' else 'FAIL' end);

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform public.update_my_gallery('{"name":"[OW A]","website_page_url":"https://example.test/pages/private-view","allow_own_website":true}');
  perform set_config('role', 'postgres', true);
  select * into r from public.galleries where id = ga;
  report := report || format(E'\n%s while switched off, staff cannot set a page or switch it on themselves', case when r.website_page_url is null and not r.allow_own_website then 'PASS' else 'FAIL' end);

  update public.galleries set allow_own_website = true where id = ga;
  perform set_config('role', 'authenticated', true);
  perform public.update_my_gallery('{"name":"[OW A]","website_page_url":" https://example.test/pages/private-view "}');
  perform set_config('role', 'postgres', true);
  select * into r from public.galleries where id = ga;
  report := report || format(E'\n%s once the admin switches it on, staff can set the page: %s', case when r.website_page_url = 'https://example.test/pages/private-view' then 'PASS' else 'FAIL' end, r.website_page_url);

  perform set_config('role', 'authenticated', true);
  perform public.update_my_gallery('{"name":"[OW A renamed]"}');
  perform set_config('role', 'postgres', true);
  select * into r from public.galleries where id = ga;
  report := report || format(E'\n%s saving the name alone leaves the page as it was', case when r.name = '[OW A renamed]' and r.website_page_url = 'https://example.test/pages/private-view' then 'PASS' else 'FAIL' end);

  perform set_config('role', 'authenticated', true);
  begin perform public.update_my_gallery('{"name":"x","website_page_url":"http://example.test/page"}'); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s a page that is not https: %s', case when msg = 'bad_page' then 'PASS' else 'FAIL' end, msg);
  begin perform public.update_my_gallery('{"name":"x","website_page_url":"https://example.test/page?x=1#y"}'); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s a page address carrying extras after ? or #: %s', case when msg = 'bad_page' then 'PASS' else 'FAIL' end, msg);
  perform public.update_my_gallery('{"name":"[OW A]","website_page_url":""}');
  perform set_config('role', 'postgres', true);
  select * into r from public.galleries where id = ga;
  report := report || format(E'\n%s clearing the field removes the page', case when r.website_page_url is null then 'PASS' else 'FAIL' end);

  raise exception 'OWN WEBSITE REPORT (all test data undone):%', report;
end
$test$;
