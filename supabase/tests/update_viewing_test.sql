-- Checks "Change works" (update_viewing), 6 checks. Fails on purpose at the
-- end so everything is undone; the report is in the error message.
do $test$
declare
  ga uuid := '00000000-0000-4000-a000-0000000000c1';
  gb uuid := '00000000-0000-4000-a000-0000000000c2';
  ua uuid := '00000000-0000-4000-b000-0000000000c1';   -- member of A
  ub uuid := '00000000-0000-4000-b000-0000000000c2';   -- member of B
  sa uuid; sb uuid; w1 uuid; w2 uuid; w3 uuid; wb uuid; v1 uuid; v2 uuid;
  n int; report text := ''; msg text;
begin
  insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
  values (ua, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'uv-a@example.test', now(), now(), now()),
         (ub, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'uv-b@example.test', now(), now(), now());
  insert into public.galleries (id, name) values (ga, '[UV A]'), (gb, '[UV B]');
  insert into public.staff (gallery_id, user_id, name, email) values (ga, ua, '[A]', 'uv-a@example.test') returning id into sa;
  insert into public.staff (gallery_id, user_id, name, email) values (gb, ub, '[B]', 'uv-b@example.test') returning id into sb;
  insert into public.works (gallery_id, title, artist, width_cm, height_cm) values (ga, '[W1]', '[x]', 50, 50) returning id into w1;
  insert into public.works (gallery_id, title, artist, width_cm, height_cm) values (ga, '[W2]', '[x]', 50, 50) returning id into w2;
  insert into public.works (gallery_id, title, artist, width_cm, height_cm) values (ga, '[W3]', '[x]', 50, 50) returning id into w3;
  insert into public.works (gallery_id, title, artist, width_cm, height_cm) values (gb, '[WB]', '[x]', 50, 50) returning id into wb;
  insert into public.viewings (gallery_id, staff_id, collector_name) values (ga, sa, '[Open]') returning id into v1;
  insert into public.viewings (gallery_id, staff_id, collector_name, closed_at) values (ga, sa, '[Closed]', now()) returning id into v2;
  insert into public.viewing_works (viewing_id, work_id, position, is_lead) values (v1, w1, 1, true), (v2, w1, 1, true);

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform public.update_viewing(v1, jsonb_build_object('work_ids', jsonb_build_array(w3, w2), 'lead_work_id', w2, 'note', '[New note]'));
  select count(*) into n from public.viewing_works where viewing_id = v1 and ((work_id = w3 and position = 1 and not is_lead) or (work_id = w2 and position = 2 and is_lead));
  report := report || format(E'\n%s a member changes the works, order and lead of their open view', case when n = 2 and (select count(*) from public.viewing_works where viewing_id = v1) = 2 then 'PASS' else 'FAIL' end);
  select count(*) into n from public.viewings where id = v1 and note = '[New note]' and collector_name = '[Open]';
  report := report || format(E'\n%s the note changes and the viewer''s name stays', case when n = 1 then 'PASS' else 'FAIL' end);

  begin perform public.update_viewing(v2, jsonb_build_object('work_ids', jsonb_build_array(w2))); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s a closed view cannot be changed: %s', case when msg = 'view_closed' then 'PASS' else 'FAIL' end, msg);

  begin perform public.update_viewing(v1, jsonb_build_object('work_ids', jsonb_build_array(wb))); msg := 'allowed';
  exception when others then msg := 'refused'; end;
  select count(*) into n from public.viewing_works where viewing_id = v1 and work_id = wb;
  report := report || format(E'\n%s another company''s work cannot be added: %s', case when msg = 'refused' and n = 0 then 'PASS' else 'FAIL' end, msg);

  begin perform public.update_viewing(v1, '{"work_ids": []}'::jsonb); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s a view cannot be left with no works: %s', case when msg = 'no_works' then 'PASS' else 'FAIL' end, msg);

  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  begin perform public.update_viewing(v1, jsonb_build_object('work_ids', jsonb_build_array(wb))); msg := 'allowed';
  exception when others then msg := sqlerrm; end;
  report := report || format(E'\n%s a member of another company cannot change it: %s', case when msg = 'not_found' then 'PASS' else 'FAIL' end, msg);

  perform set_config('role', 'postgres', true);
  raise exception 'REPORT%', report;
end $test$;
