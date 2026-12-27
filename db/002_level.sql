alter table questions add column if not exists level text not null default 'ap' check (level in ('ap', 'olympiad'));
