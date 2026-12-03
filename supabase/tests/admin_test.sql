-- Checks the owner page rules (27 checks). Like security_test.sql, it creates
-- test people and companies, acts as each of them, and fails on purpose at
-- the end so that EVERYTHING is undone. The report is in the error message.
do $test$
declare
  ga uuid := '00000000-0000-4000-a000-0000000000c1';
  gb uuid := '00000000-0000-4000-a000-0000000000c2';
  ua uuid := '00000000-0000-4000-b000-0000000000c1';   -- admin in company A
  ux uuid := '00000000-0000-4000-b000-0000000000c2';   -- signed in, not staff
  uo uuid := '00000000-0000-4000-b000-0000000000c3';   -- the owner
  uf uuid := '00000000-0000-4000-b000-0000000000c4';   -- same email as a listed owner, login not linked
  n int; total int; report text := ''; ok boolean; r text;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (ua, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'adm-a@example.test', now(), now(), now()),
         (ux, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'adm-x@example.test', now(), now(), now()),
         (uo, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'adm-owner@example.test', now(), now(), now()),
         (uf, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'adm-unlinked@example.test', now(), now(), now());
  insert into public.galleries (id, name) values (ga, '[Admin A]'), (gb, '[Admin B]');
  insert into public.staff (gallery_id, user_id, name, email) values (ga, ua, '[A]', 'adm-a@example.test');
  insert into public.owners (email, user_id) values ('adm-owner@example.test', uo), ('adm-unlinked@example.test', null);
  select count(*) into total from public.galleries;

  select state = 'setup' and works_source = 'manual' and allow_keep and allow_room_view
     and not (allow_call_request or allow_whatsapp or allow_email or allow_scale)
    into ok from public.galleries where id = ga;
  report := report || format(E'\n%s a new company starts as being set up, by hand, two switches on', case when ok then 'PASS' else 'FAIL' end);
  begin
    update public.galleries set state = 'deleted' where id = ga;
    report := report || E'\nFAIL an unknown state: allowed';
  exception when check_violation then report := report || E'\nPASS an unknown state: refused';
  end;

  -- Not signed in.
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin
    select count(*) into n from public.galleries;
    report := report || format(E'\n%s visitor reads companies: %s', case when n = 0 then 'PASS' else 'FAIL' end, n);
  exception when insufficient_privilege then report := report || E'\nPASS visitor reads companies: refused';
  end;
  begin
    perform public.admin_company_list();
    report := report || E'\nFAIL visitor opens the company list: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS visitor opens the company list: refused';
  end;

  -- A admin in company A.
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  select count(*) into n from public.galleries;
  report := report || format(E'\n%s admin reads companies: sees %s (own only)', case when n = 1 then 'PASS' else 'FAIL' end, n);
  update public.galleries set state = 'live', allow_whatsapp = true, works_source = 'shopify' where id = ga;
  get diagnostics n = row_count;
  report := report || format(E'\n%s admin changes own company''s settings: %s rows changed', case when n = 0 then 'PASS' else 'FAIL' end, n);
  update public.galleries set state = 'paused' where id = gb;
  get diagnostics n = row_count;
  report := report || format(E'\n%s admin pauses another company: %s rows changed', case when n = 0 then 'PASS' else 'FAIL' end, n);
  begin
    insert into public.galleries (name) values ('[Sneaked in]');
    report := report || E'\nFAIL admin adds a company: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS admin adds a company: refused';
  end;
  begin
    insert into public.staff (gallery_id, name, email) values (gb, '[Sneak]', 'sneak@example.test');
    report := report || E'\nFAIL admin adds an admin: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS admin adds an admin: refused';
  end;
  begin
    select count(*) into n from public.owners;
    report := report || format(E'\nFAIL admin reads the owner list: allowed (%s)', n);
  exception when insufficient_privilege then report := report || E'\nPASS admin reads the owner list: refused';
  end;
  begin
    insert into public.owners (email, user_id) values ('adm-a@example.test', ua);
    report := report || E'\nFAIL admin adds themselves as an owner: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS admin adds themselves as an owner: refused';
  end;
  begin
    perform public.admin_company_list();
    report := report || E'\nFAIL admin opens the company list: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS admin opens the company list: refused';
  end;

  -- Signed in, but not staff and not an owner.
  perform set_config('request.jwt.claims', json_build_object('sub', ux, 'role', 'authenticated')::text, true);
  select count(*) into n from public.galleries;
  report := report || format(E'\n%s signed-in stranger reads companies: %s', case when n = 0 then 'PASS' else 'FAIL' end, n);

  -- Email is on the owner list but the login has not been linked.
  perform set_config('request.jwt.claims', json_build_object('sub', uf, 'role', 'authenticated', 'email', 'adm-unlinked@example.test')::text, true);
  select count(*) into n from public.galleries;
  report := report || format(E'\n%s someone with an owner''s email but no linked login reads companies: %s', case when n = 0 then 'PASS' else 'FAIL' end, n);

  -- The owner.
  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  select count(*) into n from public.galleries;
  report := report || format(E'\n%s owner reads companies: sees %s of %s', case when n = total then 'PASS' else 'FAIL' end, n, total);
  update public.galleries set state = 'paused', allow_email = true where id = gb;
  get diagnostics n = row_count;
  report := report || format(E'\n%s owner pauses a company and turns a switch on: %s row changed', case when n = 1 then 'PASS' else 'FAIL' end, n);
  insert into public.galleries (name, works_source, works_source_address) values ('[Admin C]', 'shopify', 'example.test');
  insert into public.staff (gallery_id, name, email, phone) values (gb, '[New person]', 'adm-new@example.test', '+44 20 0000 0000');
  select count(*) into n from public.admin_company_list() l
    where (l.id = ga and l.salespeople = 1 and l.state = 'setup')
       or (l.id = gb and l.salespeople = 1 and l.state = 'paused')
       or (l.name = '[Admin C]' and l.works_source = 'shopify' and l.private_views_this_month = 0);
  report := report || format(E'\n%s owner adds a company and an admin, and the list shows them: %s of 3', case when n = 3 then 'PASS' else 'FAIL' end, n);
  -- Pausing takes effect: company A's admin loses everything, and gets it back.
  update public.galleries set state = 'paused' where id = ga;
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  select (select count(*) from public.galleries) + (select count(*) from public.staff) + (select count(*) from public.works) + (select count(*) from public.viewings) into n;
  report := report || format(E'\n%s admin of a paused company reads companies, admins, works and private views: %s', case when n = 0 then 'PASS' else 'FAIL' end, n);
  begin
    insert into public.works (gallery_id, title, artist, width_cm, height_cm) values (ga, '[While paused]', '[A]', 50, 50);
    report := report || E'\nFAIL admin of a paused company adds a work: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS admin of a paused company adds a work: refused';
  end;
  report := report || format(E'\n%s admin of a paused company is told it is paused: %s', case when public.my_company_state() = 'paused' then 'PASS' else 'FAIL' end, public.my_company_state());
  perform set_config('request.jwt.claims', json_build_object('sub', ux, 'role', 'authenticated')::text, true);
  report := report || format(E'\n%s a stranger asking for a company state gets nothing', case when public.my_company_state() is null then 'PASS' else 'FAIL' end);
  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  update public.galleries set state = 'live' where id = ga;
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  select count(*) into n from public.galleries;
  report := report || format(E'\n%s once live again the admin sees their company: %s', case when n = 1 then 'PASS' else 'FAIL' end, n);

  -- Linking an admin's login is the owner's act alone.
  begin
    perform public.admin_link_login((select id from public.staff where user_id = ua));
    report := report || E'\nFAIL admin links a login: allowed';
  exception when insufficient_privilege then report := report || E'\nPASS admin links a login: refused';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', uo, 'role', 'authenticated')::text, true);
  select public.admin_link_login(id) into r from public.staff where email = 'adm-new@example.test';
  report := report || format(E'\n%s owner links an admin with no login yet: %s', case when r = 'no-login' then 'PASS' else 'FAIL' end, r);
  perform set_config('role', 'postgres', true);
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values ('00000000-0000-4000-b000-0000000000c5', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'adm-new@example.test', now(), now(), now());
  perform set_config('role', 'authenticated', true);
  select public.admin_link_login(id) into r from public.staff where email = 'adm-new@example.test';
  select count(*) into n from public.staff where email = 'adm-new@example.test' and user_id = '00000000-0000-4000-b000-0000000000c5' and must_change_password;
  report := report || format(E'\n%s owner links an admin once the login exists, and they must choose a password: %s', case when r = 'linked' and n = 1 then 'PASS' else 'FAIL' end, r);
  update public.galleries set state = 'setup' where id = gb;
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-b000-0000000000c5', 'role', 'authenticated')::text, true);
  update public.galleries set allow_whatsapp = true where id = gb;
  get diagnostics n = row_count;
  update public.staff set must_change_password = false where user_id = '00000000-0000-4000-b000-0000000000c5';
  get diagnostics total = row_count;
  report := report || format(E'\n%s the new admin can clear their own password reminder (%s) but not change their company''s switches (%s)', case when total = 1 and n = 0 then 'PASS' else 'FAIL' end, total, n);

  -- With row level security on, removing a row needs a rule that allows it.
  select count(*) into n from pg_catalog.pg_policies
    where schemaname = 'public' and tablename in ('galleries', 'owners') and cmd in ('DELETE', 'ALL');
  report := report || format(E'\n%s nobody, owner included, can remove a company for good: %s rules allow it', case when n = 0 then 'PASS' else 'FAIL' end, n);

  perform set_config('role', 'postgres', true);
  raise exception 'ADMIN REPORT (all test data undone):%', report;
end
$test$;
