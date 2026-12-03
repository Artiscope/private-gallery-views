-- Checks the ArtCMS functions (14 checks). Runs inside a transaction that
-- is rolled back, so it leaves nothing behind. Every row should say true.
begin;
create temp table r (k text, ok boolean) on commit drop;
do $$
declare
  a record; b record; u record; n int; lead text; st record; failed boolean;
  base jsonb := '{"gallery":{"id":"test-g","name":"[Check gallery]"},"salesperson":{"name":"[Check person]","email":"Check.Person@example.test","phone":"+44 20 0000 0000"},"view":{"id":"pv-1","collector_name":"[Check collector]","lead_work_id":"w2"},"works":[{"id":"w1","title":"[One]","artist":"[A]","width_cm":100,"height_cm":80,"price":"[Price]"},{"id":"w2","title":"[Two]","artist":"[A]","width_cm":60,"height_cm":90,"framed":true,"frame_colour":"#16110f"}]}';
begin
  select * into a from public.artcms_create_viewing(base);
  insert into r values ('creates a view with a link code', a.created and a.token ~ '^[A-Za-z0-9]{24}$');
  select count(*) into n from public.viewing_works where viewing_id = a.id;
  insert into r values ('hangs both works', n = 2);
  select w.external_id into lead from public.viewing_works vw join public.works w on w.id = vw.work_id where vw.viewing_id = a.id and vw.is_lead;
  insert into r values ('lead work is the one named', lead = 'w2');
  select s.* into st from public.viewings v join public.staff s on s.id = v.staff_id where v.id = a.id;
  insert into r values ('salesperson stored with number, email lower case, whatsapp from phone', st.email = 'check.person@example.test' and st.phone = '+44 20 0000 0000' and st.whatsapp = '+44 20 0000 0000');
  select * into b from public.artcms_create_viewing(jsonb_set(jsonb_set(base, '{view,collector_name}', '"[Renamed]"'), '{salesperson,phone}', '"+44 20 1111 1111"'));
  insert into r values ('sending again updates the same view and link', b.id = a.id and b.token = a.token and not b.created);
  select count(*) into n from public.works where source = 'artcms' and external_id in ('w1','w2');
  insert into r values ('works are not duplicated', n = 2);
  select count(*) into n from public.staff where email = 'check.person@example.test' and phone = '+44 20 1111 1111';
  insert into r values ('salesperson not duplicated, new number picked up', n = 1);
  select * into u from public.artcms_update_viewing('{"view_id":"pv-1","close":true}');
  insert into r values ('close works', u.closed_at is not null);
  select * into u from public.artcms_update_viewing('{"view_id":"pv-1","close":false}');
  insert into r values ('reopen works', u.closed_at is null);
  failed := false; begin perform public.artcms_create_viewing(base #- '{works}'); exception when others then failed := true; end;
  insert into r values ('refuses a view with no works', failed);
  failed := false; begin perform public.artcms_create_viewing(jsonb_set(base, '{works}', (select jsonb_agg(jsonb_build_object('id','x'||i,'title','t','artist','a','width_cm',10,'height_cm',10)) from generate_series(1,16) i))); exception when others then failed := true; end;
  insert into r values ('refuses 16 works', failed);
  failed := false; begin perform public.artcms_create_viewing(jsonb_set(base, '{salesperson,email}', '"nope"')); exception when others then failed := true; end;
  insert into r values ('refuses a bad salesperson email', failed);
  failed := false; begin perform public.artcms_update_viewing('{"view_id":"pv-1","ends_at":"2020-01-01T00:00:00Z"}'); exception when others then failed := true; end;
  insert into r values ('refuses an end date in the past', failed);
end $$;
insert into r select 'visitors and signed-in staff cannot run it', not has_function_privilege('anon','public.artcms_create_viewing(jsonb)','execute') and not has_function_privilege('authenticated','public.artcms_create_viewing(jsonb)','execute') and has_function_privilege('service_role','public.artcms_create_viewing(jsonb)','execute');
select * from r;
rollback;
