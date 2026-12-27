-- A saved report holds the results only. The uploaded order file is never stored.
create table report (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" ("id") on delete cascade,
  name text not null check (length(name) between 1 and 80),
  customers integer not null,
  drifting integer not null,
  as_of date not null,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create index report_by_user on report (user_id, created_at desc);
