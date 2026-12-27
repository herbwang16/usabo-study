-- Progress is an append-only log of attempts. Mastery, streak and achievements
-- are derived from it in the client, so two devices can never conflict.
begin;

create table profiles (
  user_id uuid primary key references auth.users on delete cascade,
  role text not null check (role in ('student', 'viewer'))
);

create table concepts (
  id text primary key,
  area text not null check (area in ('cell','plant','animal','ethology','genetics','ecology','biosystematics')),
  topic text not null,
  title text not null,
  sort int not null,
  refs jsonb not null default '[]',
  prereqs text[] not null default '{}'
);

create table questions (
  id text primary key,
  concept_id text not null references concepts,
  kind text not null check (kind in ('recall','application','data')),
  stem text not null,
  options jsonb not null check (jsonb_array_length(options) = 5),
  answer int not null check (answer between 0 and 4),
  why jsonb not null check (jsonb_array_length(why) = 5),
  ref text not null,
  diagnostic boolean not null default false,
  status text not null default 'live' check (status in ('live','retired'))
);
create index on questions (concept_id);

create table attempts (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  question_id text not null references questions,
  chosen int not null check (chosen between 0 and 4),
  correct boolean not null,
  confidence text not null check (confidence in ('sure','unsure','guess')),
  mode text not null check (mode in ('diagnostic','review','focus','mixed')),
  ms int not null check (ms >= 0),
  answered_at timestamptz not null default now()
);
create index on attempts (user_id, answered_at);

create table reports (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  question_id text not null references questions,
  note text not null default '' check (length(note) <= 2000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table mocks (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  paper text not null check (length(paper) <= 200),
  taken_on date not null,
  score numeric not null check (score >= 0),
  out_of numeric not null check (out_of > 0),
  by_area jsonb not null default '{}'
);

create table settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null default '{}'
);

create schema if not exists private;
create function private.my_role() returns text
  language sql stable security definer set search_path = ''
  as $$ select role from public.profiles where user_id = (select auth.uid()) $$;
revoke all on function private.my_role() from public;
grant usage on schema private to authenticated;
grant execute on function private.my_role() to authenticated;

alter table profiles  enable row level security;
alter table concepts  enable row level security;
alter table questions enable row level security;
alter table attempts  enable row level security;
alter table reports   enable row level security;
alter table mocks     enable row level security;
alter table settings  enable row level security;

revoke all on profiles, concepts, questions, attempts, reports, mocks, settings from anon, authenticated;
grant select on profiles, concepts, questions, attempts, reports, mocks, settings to authenticated;
grant insert (id, question_id, chosen, correct, confidence, mode, ms, answered_at) on attempts to authenticated;
grant insert (id, question_id, note) on reports to authenticated;
grant insert (id, paper, taken_on, score, out_of, by_area), delete on mocks to authenticated;
grant insert (data), update (data) on settings to authenticated;

-- An account without a profile row sees nothing, even if signups are left open.
create policy read on profiles  for select to authenticated using (user_id = (select auth.uid()) or (select private.my_role()) = 'viewer');
create policy read on concepts  for select to authenticated using ((select private.my_role()) is not null);
create policy read on questions for select to authenticated using ((select private.my_role()) is not null);

create policy read on attempts for select to authenticated using ((select private.my_role()) = 'viewer' or ((select private.my_role()) = 'student' and user_id = (select auth.uid())));
create policy read on reports  for select to authenticated using ((select private.my_role()) = 'viewer' or ((select private.my_role()) = 'student' and user_id = (select auth.uid())));
create policy read on mocks    for select to authenticated using ((select private.my_role()) = 'viewer' or ((select private.my_role()) = 'student' and user_id = (select auth.uid())));
create policy read on settings for select to authenticated using ((select private.my_role()) = 'viewer' or ((select private.my_role()) = 'student' and user_id = (select auth.uid())));

create policy add on attempts for insert to authenticated with check ((select private.my_role()) = 'student' and user_id = (select auth.uid()));
create policy add on reports  for insert to authenticated with check ((select private.my_role()) = 'student' and user_id = (select auth.uid()));
create policy add on mocks    for insert to authenticated with check ((select private.my_role()) = 'student' and user_id = (select auth.uid()));
create policy del on mocks    for delete to authenticated using ((select private.my_role()) = 'student' and user_id = (select auth.uid()));
create policy add on settings for insert to authenticated with check ((select private.my_role()) = 'student' and user_id = (select auth.uid()));
create policy upd on settings for update to authenticated using ((select private.my_role()) = 'student' and user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

commit;
