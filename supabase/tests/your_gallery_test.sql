-- Checks that staff can change only their own company's name, logo and
-- colours (9 checks). Fails on purpose at the end so everything is undone;
-- the report is in the error message.
do $test$
declare
  ga uuid := '00000000-0000-4000-a000-0000000000e1';
  gb uuid := '00000000-0000-4000-a000-0000000000e2';
  ua uuid := '00000000-0000-4000-b000-0000000000e1';
  ux uuid := '00000000-0000-4000-b000-0000000000e2';
  report text := ''; ok boolean; msg text; r record;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (ua, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'yg-a@example.test', now(), now(), now()),
         (ux, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'yg-x@example.test', now(), now(), now());
  insert into public.galleries (id, name) values (ga, '[YG A]'), (gb, '[YG B]');
  insert into public.staff (gallery_id, user_id, name, email) values (ga, ua, '[A]', 'yg-a@example.test');

  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin perform public.update_my_gallery('{"name":"x"}'); msg := 'allowed';
  exception when insufficient_privilege then msg := 'refused'; end;
  report := report || format(E'\n%s visitor changes a gallery: %s', case when msg = 'refused' then 'PASS' else 'FAIL' end, msg);

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ux, 'role', 'authenticated')::text, true);
  begin perform public.update_my_gallery('{"name":"x"}'); msg := 'allowed';
  exception when insufficient_privilege then msg := 'refused'; end;
  report := report || format(E'\n%s signed-in stranger changes a gallery: %s', case when msg = 'refused' then 'PASS' else 'FAIL' end, msg);

  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform public.update_my_gallery(jsonb_build_object('name', '  [YG A renamed]  ', 'logo', ga::text || '/_brand/logo-1.png',
    'accent_colour', '#c98a62', 'feature_wall_colour', '#1f2f45', 'state', 'paused', 'allow_whatsapp', true, 'protected', true, 'id', gb));
  perform set_config('role', 'postgres', true);
  select * into r from public.galleries where id = ga;
  report := report || format(E'\n%s staff change their own name, logo and colours: %s', case when r.name = '[YG A renamed]' and r.logo = ga::text || '/_brand/logo-1.png' and r.accent_colour = '#c98a62' and r.feature_wall_colour = '#1f2f45' then 'PASS' else 'FAIL' end, r.name);
  report := report || format(E'\n%s state, switches and protection sent along are ignored: %s, whatsapp %s, protected %s', case when r.state = 'setup' and not r.allow_whatsapp and not r.protected then 'PASS' else 'FAIL' end, r.state, r.allow_whatsapp, r.protected);
  ok := (select name = '[YG B]' and logo is null and accent_colour is null from public.galleries where id = gb);
  report := report || format(E'\n%s the other company is untouched', case when ok then 'PASS' else 'FAIL' end);

  perform set_config('role', 'authenticated', true);
  begin perform public.update_my_gallery(jsonb_build_object('name', 'x', 'logo', gb::text || '/_brand/logo-1.png')); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s a logo from another company''s folder: %s', case when msg = 'bad_logo' then 'PASS' else 'FAIL' end, msg);
  begin perform public.update_my_gallery('{"name":"x","logo":"https://example.test/logo.png"}'); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s a logo from another website: %s', case when msg = 'bad_logo' then 'PASS' else 'FAIL' end, msg);
  begin perform public.update_my_gallery('{"name":"x","accent_colour":"brass"}'); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s a colour that is not a colour code: %s', case when msg = 'bad_colour' then 'PASS' else 'FAIL' end, msg);
  begin perform public.update_my_gallery('{"name":"   "}'); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s an empty name: %s', case when msg = 'name_missing' then 'PASS' else 'FAIL' end, msg);

  perform set_config('role', 'postgres', true);
  raise exception 'YOUR GALLERY REPORT (all test data undone):%', report;
end
$test$;
