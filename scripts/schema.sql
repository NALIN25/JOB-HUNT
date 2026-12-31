create table if not exists hunt.person (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references hunt."user"(id) on delete cascade,
  name text not null, cv jsonb not null, review jsonb, prefs jsonb not null,
  confirmed jsonb not null default '[]', file_name text not null default '',
  daily boolean not null default false, last_hunt timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists person_user on hunt.person(user_id);

create table if not exists hunt.job (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references hunt."user"(id) on delete cascade,
  person_id uuid not null references hunt.person(id) on delete cascade,
  portal text not null, title text not null, company text not null default '', location text not null default '',
  mode text not null default '', posted date, posted_about boolean not null default false, closes date,
  pay text not null default '', pay_min double precision not null default 0, exp text not null default '',
  url text not null default '', apply_url text not null default '', snippet text not null default '', tags jsonb not null default '[]',
  description text not null default '', score int, why text not null default '', gap text not null default '',
  status text not null default 'new', closed boolean not null default false, applied_on date,
  pack jsonb, contacts jsonb, created_at timestamptz not null default now()
);
create index if not exists job_person on hunt.job(person_id, created_at desc);
create unique index if not exists job_url on hunt.job(person_id, url) where url <> '';

create table if not exists hunt.mailbox (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references hunt."user"(id) on delete cascade,
  email text not null, token text not null, broken boolean not null default false,
  created_at timestamptz not null default now(), unique(user_id, email)
);

create table if not exists hunt.sent (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references hunt."user"(id) on delete cascade,
  job_id uuid references hunt.job(id) on delete set null,
  mailbox text not null, recipient text not null, subject text not null, body text not null, file_name text not null default '',
  state text not null default 'sending', created_at timestamptz not null default now()
);
create index if not exists sent_user on hunt.sent(user_id, created_at desc);

create table if not exists hunt.secret (
  user_id text not null references hunt."user"(id) on delete cascade,
  kind text not null, value text not null, hint text not null default '', model text not null default '',
  primary key(user_id, kind)
);

create table if not exists hunt.setting (
  user_id text primary key references hunt."user"(id) on delete cascade,
  first_ai text not null default 'gemini'
);

create table if not exists hunt.usage_day (
  user_id text not null references hunt."user"(id) on delete cascade,
  day date not null, kind text not null, n int not null default 0,
  primary key(user_id, day, kind)
);

-- The one person who runs the site.
create table if not exists hunt.admin (
  only_one boolean primary key default true check (only_one),
  user_id text not null references hunt."user"(id) on delete cascade
);
create table if not exists hunt.shared_key (kind text primary key, value text not null, hint text not null default '', model text not null default '');
create table if not exists hunt.site (only_one boolean primary key default true check (only_one), free_ai int, free_hunts int);
alter table hunt.site add column if not exists last_daily timestamptz;
alter table hunt.site add column if not exists first_ai text;
alter table hunt.shared_key add column if not exists trouble text;
alter table hunt.shared_key add column if not exists trouble_at timestamptz;

-- What each person did, for the Admin page. Kept for 180 days.
create table if not exists hunt.event (
  id bigint generated always as identity primary key,
  user_id text not null references hunt."user"(id) on delete cascade,
  kind text not null, detail text not null default '', at timestamptz not null default now()
);
create index if not exists event_user on hunt.event(user_id, at desc);
create index if not exists event_at on hunt.event(at desc);
-- Keys are the admin's alone now. Ones other people saved earlier can no longer be used, so they are not kept.
delete from hunt.secret where exists (select 1 from hunt.admin) and user_id not in (select user_id from hunt.admin);

-- The agent: what each person lets it do, and what it did. Adding the column also adds LinkedIn to searches saved before it existed.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema='hunt' and table_name='person' and column_name='rules') then
    alter table hunt.person add column rules jsonb not null default '{}';
    update hunt.person set prefs = jsonb_set(prefs, '{portals}', '["LinkedIn"]'::jsonb || coalesce(prefs->'portals', '[]'::jsonb)) where not coalesce(prefs->'portals', '[]'::jsonb) ? 'LinkedIn';
  end if;
end $$;
alter table hunt.person add column if not exists agent_at timestamptz;
alter table hunt.job add column if not exists tries int not null default 0;
-- Search terms worked out from the resume, and jobs found by looking further away or read in full before scoring.
alter table hunt.person add column if not exists aim jsonb;
alter table hunt.job add column if not exists far boolean not null default false;
alter table hunt.job add column if not exists checked boolean not null default false;
create table if not exists hunt.notice (
  id bigint generated always as identity primary key,
  user_id text not null references hunt."user"(id) on delete cascade,
  person_id uuid not null references hunt.person(id) on delete cascade,
  job_id uuid references hunt.job(id) on delete cascade,
  kind text not null, text text not null, seen boolean not null default false, at timestamptz not null default now()
);
create index if not exists notice_user on hunt.notice(user_id, at desc);
create table if not exists hunt.push (
  endpoint text primary key, user_id text not null references hunt."user"(id) on delete cascade,
  p256dh text not null, auth text not null, created_at timestamptz not null default now()
);
create index if not exists push_user on hunt.push(user_id);
alter table hunt.site add column if not exists push_public text;
alter table hunt.site add column if not exists push_private text;
-- Which job sites a person has their own login for. Never a password.
alter table hunt.setting add column if not exists accounts jsonb not null default '{}';

-- The app reads the database only from its own server. On Supabase this keeps the public data API out too.
alter table hunt."user" enable row level security;
alter table hunt."session" enable row level security;
alter table hunt."account" enable row level security;
alter table hunt."verification" enable row level security;
alter table hunt."rateLimit" enable row level security;
alter table hunt.person enable row level security;
alter table hunt.job enable row level security;
alter table hunt.mailbox enable row level security;
alter table hunt.sent enable row level security;
alter table hunt.secret enable row level security;
alter table hunt.setting enable row level security;
alter table hunt.usage_day enable row level security;
alter table hunt.admin enable row level security;
alter table hunt.shared_key enable row level security;
alter table hunt.site enable row level security;
alter table hunt.event enable row level security;
alter table hunt.notice enable row level security;
alter table hunt.push enable row level security;
