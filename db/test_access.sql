-- Access-rule check. Creates fake users and rows, then rolls everything back.
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1','s@test.invalid'),
  ('00000000-0000-0000-0000-0000000000a2','v@test.invalid'),
  ('00000000-0000-0000-0000-0000000000a3','x@test.invalid');
insert into profiles values ('00000000-0000-0000-0000-0000000000a1','student'),('00000000-0000-0000-0000-0000000000a2','viewer');
insert into concepts (id,area,topic,title,sort) values ('_t','cell','t','t',0);
insert into questions (id,concept_id,kind,stem,options,answer,why,ref) values ('_q','_t','recall','s','[1,2,3,4,5]',0,'[1,2,3,4,5]','r');
create function pg_temp.denied(q text) returns void language plpgsql as $$
begin
  begin execute q; exception when insufficient_privilege then return; end;
  raise exception 'should have been denied: %', q;
end $$;
grant execute on function pg_temp.denied(text) to anon, authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
insert into attempts (id,question_id,chosen,correct,confidence,mode,ms) values (gen_random_uuid(),'_q',0,true,'sure','mixed',900);
insert into settings (data) values ('{"a":1}') on conflict (user_id) do update set data = excluded.data;
insert into settings (data) values ('{"a":2}') on conflict (user_id) do update set data = excluded.data;
do $$ begin assert (select count(*) from attempts)=1 and (select data->>'a' from settings)='2' and (select count(*) from questions where id='_q')=1, 'student'; end $$;
select pg_temp.denied('update attempts set correct=false');
select pg_temp.denied('delete from attempts');
select pg_temp.denied('update questions set answer=1');
select pg_temp.denied('update profiles set role=''viewer''');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
do $$ begin assert (select count(*) from attempts where question_id='_q')=1, 'viewer reads'; end $$;
select pg_temp.denied('insert into attempts (id,question_id,chosen,correct,confidence,mode,ms) values (gen_random_uuid(),''_q'',0,true,''sure'',''mixed'',9)');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}';
do $$ begin assert (select count(*) from attempts)=0 and (select count(*) from questions)=0 and (select count(*) from concepts)=0 and (select count(*) from profiles)=0, 'stranger'; end $$;
select pg_temp.denied('insert into settings (data) values (''{}'')');

set local role anon;
select pg_temp.denied('select * from questions');
select pg_temp.denied('select * from attempts');
rollback;
\echo ACCESS RULES OK
