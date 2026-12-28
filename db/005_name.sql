-- Shown to the viewer when there is more than one student. Set by hand, never in this repo.
alter table profiles add column if not exists name text not null default '' check (length(name) <= 40);
