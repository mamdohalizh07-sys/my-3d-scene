/**
 * Ordered, append-only. Never edit a migration that has shipped: add a new one.
 * Everything lives in the `oddly` schema, which Supabase's public REST API does
 * not expose, and RLS is on as a second barrier. Only the server connects.
 */
export const migrations: { id: string; sql: string }[] = [
  {
    id: "0001_init",
    sql: `
create table oddly.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text not null,
  password_hash text not null,
  role text not null default 'member' check (role in ('member','admin')),
  created_at timestamptz not null default now()
);

create table oddly.sessions (
  token_hash text primary key,
  user_id uuid not null references oddly.users(id) on delete cascade,
  expires_at timestamptz not null
);
create index sessions_user on oddly.sessions(user_id);

create table oddly.auth_attempts (
  key text not null,
  at timestamptz not null default now()
);
create index auth_attempts_key on oddly.auth_attempts(key, at);

create table oddly.experiences (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category text not null check (category in ('mind','mystery','universe','challenge','impossible')),
  engine text not null,
  access text not null default 'free' check (access in ('free','premium')),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  title_ar text not null,
  title_en text not null,
  tagline_ar text not null default '',
  tagline_en text not null default '',
  description_ar text not null default '',
  description_en text not null default '',
  minutes int not null default 5 check (minutes > 0),
  max_points int not null default 100 check (max_points >= 0),
  sort int not null default 0,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table oddly.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  kind text not null check (kind in ('experience','membership')),
  experience_id uuid references oddly.experiences(id),
  duration_days int check (duration_days > 0),
  title_ar text not null,
  title_en text not null,
  description_ar text not null default '',
  description_en text not null default '',
  price_minor int not null check (price_minor >= 0),
  currency text not null default 'SAR',
  points_price int check (points_price > 0),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  check ((kind = 'experience' and experience_id is not null) or (kind = 'membership' and duration_days is not null))
);

create table oddly.orders (
  id uuid primary key default gen_random_uuid(),
  number int generated always as identity (start with 1001),
  user_id uuid not null references oddly.users(id),
  product_id uuid not null references oddly.products(id),
  method text not null check (method in ('points','manual')),
  amount_minor int not null default 0,
  currency text not null,
  points int not null default 0,
  status text not null default 'pending' check (status in ('pending','paid','cancelled')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references oddly.users(id)
);
create index orders_user on oddly.orders(user_id);
create unique index orders_one_pending on oddly.orders(user_id, product_id) where status = 'pending';

create table oddly.entitlements (
  user_id uuid not null references oddly.users(id) on delete cascade,
  experience_id uuid not null references oddly.experiences(id),
  order_id uuid references oddly.orders(id),
  created_at timestamptz not null default now(),
  primary key (user_id, experience_id)
);

create table oddly.memberships (
  user_id uuid primary key references oddly.users(id) on delete cascade,
  expires_at timestamptz not null
);

create table oddly.progress (
  user_id uuid not null references oddly.users(id) on delete cascade,
  experience_id uuid not null references oddly.experiences(id),
  state jsonb,
  best_score int not null default 0,
  plays int not null default 0,
  last_result jsonb,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, experience_id)
);

create table oddly.points_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references oddly.users(id) on delete cascade,
  delta int not null,
  reason text not null check (reason in ('experience','achievement','purchase','admin')),
  ref text not null default '',
  created_at timestamptz not null default now()
);
create index points_ledger_user on oddly.points_ledger(user_id, created_at desc);

create table oddly.user_achievements (
  user_id uuid not null references oddly.users(id) on delete cascade,
  code text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, code)
);

alter table oddly.users enable row level security;
alter table oddly.sessions enable row level security;
alter table oddly.auth_attempts enable row level security;
alter table oddly.experiences enable row level security;
alter table oddly.products enable row level security;
alter table oddly.orders enable row level security;
alter table oddly.entitlements enable row level security;
alter table oddly.memberships enable row level security;
alter table oddly.progress enable row level security;
alter table oddly.points_ledger enable row level security;
alter table oddly.user_achievements enable row level security;
`,
  },
];
