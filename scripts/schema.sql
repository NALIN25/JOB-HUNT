create table if not exists person (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user"(id) on delete cascade,
  name text not null, cv jsonb not null, review jsonb, prefs jsonb not null,
  confirmed jsonb not null default '[]', file_name text not null default '',
  daily boolean not null default false, last_hunt timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists person_user on person(user_id);

create table if not exists job (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user"(id) on delete cascade,
  person_id uuid not null references person(id) on delete cascade,
  portal text not null, title text not null, company text not null default '', location text not null default '',
  mode text not null default '', posted date, posted_about boolean not null default false, closes date,
  pay text not null default '', pay_min double precision not null default 0, exp text not null default '',
  url text not null default '', apply_url text not null default '', snippet text not null default '', tags jsonb not null default '[]',
  description text not null default '', score int, why text not null default '', gap text not null default '',
  status text not null default 'new', closed boolean not null default false, applied_on date,
  pack jsonb, contacts jsonb, created_at timestamptz not null default now()
);
create index if not exists job_person on job(person_id, created_at desc);
create unique index if not exists job_url on job(person_id, url) where url <> '';

create table if not exists mailbox (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user"(id) on delete cascade,
  email text not null, token text not null, broken boolean not null default false,
  created_at timestamptz not null default now(), unique(user_id, email)
);

create table if not exists sent (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user"(id) on delete cascade,
  job_id uuid references job(id) on delete set null,
  mailbox text not null, recipient text not null, subject text not null, body text not null, file_name text not null default '',
  state text not null default 'sending', created_at timestamptz not null default now()
);
create index if not exists sent_user on sent(user_id, created_at desc);

create table if not exists secret (
  user_id text not null references "user"(id) on delete cascade,
  kind text not null, value text not null, hint text not null default '', model text not null default '',
  primary key(user_id, kind)
);

create table if not exists setting (
  user_id text primary key references "user"(id) on delete cascade,
  first_ai text not null default 'gemini'
);

create table if not exists usage_day (
  user_id text not null references "user"(id) on delete cascade,
  day date not null, kind text not null, n int not null default 0,
  primary key(user_id, day, kind)
);

-- The app reads the database only from its own server. On Supabase this also closes the public data API.
alter table "user" enable row level security;
alter table "session" enable row level security;
alter table "account" enable row level security;
alter table "verification" enable row level security;
alter table "rateLimit" enable row level security;
alter table person enable row level security;
alter table job enable row level security;
alter table mailbox enable row level security;
alter table sent enable row level security;
alter table secret enable row level security;
alter table setting enable row level security;
alter table usage_day enable row level security;
