alter table attempts add column if not exists reason text not null default '' check (length(reason) <= 1000);
grant insert (reason) on attempts to authenticated;
