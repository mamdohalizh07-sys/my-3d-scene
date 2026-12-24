-- MZ USERNAME HUNTER: schema, RLS and server-only functions.
-- Rule of thumb: browsers may READ their own rows. Everything that touches
-- quotas, check results or administration is written by the server
-- (service_role) only.

-- ---------------------------------------------------------------- types
create type public.platform as enum ('tiktok', 'snapchat');
create type public.name_status as enum ('available_confirmed', 'taken', 'invalid', 'unconfirmed');
create type public.check_method as enum ('rules', 'official_api', 'manual', 'none');

-- ---------------------------------------------------------------- plans
create table public.plans (
  id text primary key check (id ~ '^[a-z_]{2,30}$'),
  name_ar text not null check (char_length(name_ar) between 1 and 60),
  name_en text not null check (char_length(name_en) between 1 and 60),
  -- NULL means "not priced yet"; the site then says so instead of inventing one.
  price_monthly numeric(10,2) check (price_monthly >= 0),
  currency text not null default 'SAR' check (currency ~ '^[A-Z]{3}$'),
  daily_generate_limit int not null check (daily_generate_limit between 0 and 1000000),
  daily_check_limit int not null check (daily_check_limit between 0 and 100000),
  max_batch int not null check (max_batch between 1 and 500),
  max_favorites int not null check (max_favorites between 0 and 100000),
  is_active boolean not null default true,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.plans (id, name_ar, name_en, price_monthly, daily_generate_limit, daily_check_limit, max_batch, max_favorites, sort_order) values
  ('free',     'المجانية',   'Free',         0,    300,   20,  50,   50,   1),
  ('pro',      'الاحترافية', 'Professional', null, 5000,  200, 200,  1000, 2),
  ('business', 'الأعمال',    'Business',     null, 25000, 1000, 500, 10000, 3);

-- ---------------------------------------------------------------- users
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  locale text not null default 'ar' check (locale in ('ar', 'en')),
  role text not null default 'user' check (role in ('user', 'admin')),
  is_suspended boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  plan_id text not null default 'free' references public.plans (id),
  status text not null default 'active' check (status in ('active', 'past_due', 'canceled')),
  source text not null default 'default' check (source in ('default', 'admin', 'payment')),
  -- Filled in by a payment provider once one is connected.
  provider text,
  provider_subscription_id text unique,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, locale)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 60),
    case when new.raw_user_meta_data ->> 'locale' = 'en' then 'en' else 'ar' end
  );
  insert into public.subscriptions (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- searches & results
create table public.searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform public.platform not null,
  length int not null check (length between 3 and 6),
  style text not null check (style in ('random', 'pronounceable', 'pattern')),
  params jsonb not null default '{}',
  requested int not null,
  generated int not null default 0,
  created_at timestamptz not null default now()
);
create index searches_user_idx on public.searches (user_id, created_at desc);

create table public.results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  search_id uuid references public.searches (id) on delete set null,
  platform public.platform not null,
  username text not null check (char_length(username) between 1 and 30),
  score int not null default 0,
  -- last_checked_at IS NULL means "candidate, never checked".
  status public.name_status not null default 'unconfirmed',
  method public.check_method not null default 'none',
  reason text not null default 'not_checked',
  last_checked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, platform, username),
  unique (id, user_id)
);
create index results_user_idx on public.results (user_id, created_at desc);
create index results_search_idx on public.results (search_id);
create index results_status_idx on public.results (user_id, status) where last_checked_at is not null;

create table public.checks (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  result_id uuid references public.results (id) on delete set null,
  platform public.platform not null,
  username text not null,
  status public.name_status not null,
  method public.check_method not null,
  reason text not null,
  http_status int,
  duration_ms int,
  created_at timestamptz not null default now()
);
create index checks_user_idx on public.checks (user_id, created_at desc);
create index checks_result_idx on public.checks (result_id);
create index checks_created_idx on public.checks (created_at);

create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  result_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, result_id),
  -- Composite key: nobody can favourite a row that is not theirs.
  foreign key (result_id, user_id) references public.results (id, user_id) on delete cascade
);
create index favorites_result_idx on public.favorites (result_id, user_id);

create table public.activity_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null check (action in ('generate', 'check', 'manual', 'export', 'favorite_add', 'favorite_remove', 'result_delete', 'search_delete', 'profile_update', 'report')),
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index activity_user_idx on public.activity_log (user_id, created_at desc);

create table public.usage_daily (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null default ((now() at time zone 'utc')::date),
  generated int not null default 0 check (generated >= 0),
  checked int not null default 0 check (checked >= 0),
  primary key (user_id, day)
);
create index usage_day_idx on public.usage_daily (day);

-- ---------------------------------------------------------------- reports
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('wrong_result', 'bug', 'abuse', 'upgrade_request', 'other')),
  platform public.platform,
  username text check (char_length(username) <= 30),
  message text not null check (char_length(message) between 5 and 2000),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'dismissed')),
  admin_note text not null default '' check (char_length(admin_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_user_idx on public.reports (user_id, created_at desc);

-- ---------------------------------------------------------------- server-only tables
create table public.error_logs (
  id bigint generated always as identity primary key,
  source text not null,
  message text not null,
  context jsonb not null default '{}',
  user_id uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index error_logs_idx on public.error_logs (created_at desc);
create index error_logs_user_idx on public.error_logs (user_id);

create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target text not null default '',
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index admin_audit_actor_idx on public.admin_audit_log (actor_id);

create table public.app_settings (
  id boolean primary key default true check (id),
  tiktok_check_enabled boolean not null default true,
  generation_enabled boolean not null default true,
  -- Ceiling for the whole site, so we stay a polite client of the official API.
  global_checks_per_minute int not null default 30 check (global_checks_per_minute between 0 and 600),
  recheck_cooldown_seconds int not null default 60 check (recheck_cooldown_seconds between 10 and 86400),
  updated_at timestamptz not null default now()
);
insert into public.app_settings default values;

-- Circuit breaker: when a platform says "slow down" we stop asking.
create table public.provider_state (
  platform public.platform primary key,
  paused_until timestamptz,
  reason text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.provider_state (platform) values ('tiktok'), ('snapchat');

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key, window_start)
);
create index rate_limits_window_idx on public.rate_limits (window_start);

-- ---------------------------------------------------------------- functions
create function public.effective_plan(p_user uuid) returns public.plans
language sql stable security definer set search_path = '' as $$
  select p.* from public.plans p
  where p.id = coalesce(
    (select s.plan_id from public.subscriptions s
     where s.user_id = p_user and s.status = 'active'
       and (s.current_period_end is null or s.current_period_end > now())),
    'free')
$$;

-- Takes up to p_amount from today's allowance; returns how much was granted.
create function public.consume_quota(p_user uuid, p_kind text, p_amount int)
returns table (granted int, used int, quota int)
language plpgsql security definer set search_path = '' as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_plan public.plans;
  v_used int;
begin
  if p_kind not in ('generate', 'check') or p_amount < 1 then
    raise exception 'bad_quota_request';
  end if;
  v_plan := public.effective_plan(p_user);
  quota := case p_kind when 'generate' then v_plan.daily_generate_limit else v_plan.daily_check_limit end;
  insert into public.usage_daily (user_id, day) values (p_user, v_day) on conflict do nothing;
  -- Row lock: parallel requests cannot both spend the same allowance.
  select case p_kind when 'generate' then u.generated else u.checked end into v_used
    from public.usage_daily u where u.user_id = p_user and u.day = v_day for update;
  granted := greatest(0, least(p_amount, quota - v_used));
  used := v_used + granted;
  if p_kind = 'generate' then
    update public.usage_daily u set generated = v_used + granted where u.user_id = p_user and u.day = v_day;
  else
    update public.usage_daily u set checked = v_used + granted where u.user_id = p_user and u.day = v_day;
  end if;
  return next;
end $$;

create function public.refund_quota(p_user uuid, p_kind text, p_amount int) returns void
language sql security definer set search_path = '' as $$
  update public.usage_daily set
    generated = greatest(0, generated - case when p_kind = 'generate' then p_amount else 0 end),
    checked   = greatest(0, checked   - case when p_kind = 'check'    then p_amount else 0 end)
  where user_id = p_user and day = (now() at time zone 'utc')::date and p_amount > 0
$$;

-- Fixed-window limiter. Returns true when the call is allowed.
create function public.hit_rate_limit(p_key text, p_limit int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  insert into public.rate_limits as r (key, window_start, hits) values (p_key, v_start, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
    delete from public.error_logs where created_at < now() - interval '90 days';
  end if;
  return v_hits <= p_limit;
end $$;

-- Stores up to p_limit names the user has never seen before on this platform.
create function public.store_results(p_user uuid, p_search uuid, p_platform public.platform, p_names text[], p_scores int[], p_limit int)
returns setof public.results
language plpgsql security definer set search_path = '' as $$
begin
  return query
  insert into public.results (user_id, search_id, platform, username, score)
  select p_user, p_search, p_platform, n.name, n.score
  from unnest(p_names, p_scores) with ordinality as n(name, score, ord)
  where not exists (
    select 1 from public.results r
    where r.user_id = p_user and r.platform = p_platform and r.username = n.name)
  order by n.ord
  limit p_limit
  on conflict (user_id, platform, username) do nothing
  returning *;
end $$;

create function public.enforce_favorites_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.profiles where id = new.user_id for update;
  if (select count(*) from public.favorites where user_id = new.user_id)
     >= (public.effective_plan(new.user_id)).max_favorites then
    raise exception 'favorites_limit';
  end if;
  return new;
end $$;
create trigger favorites_limit before insert on public.favorites
  for each row execute function public.enforce_favorites_limit();

-- Deletes a search and its results, keeping the ones saved as favourites.
create function public.delete_search(p_search uuid) returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.results r where r.search_id = p_search and r.user_id = (select auth.uid())
    and not exists (select 1 from public.favorites f where f.result_id = r.id);
  delete from public.searches s where s.id = p_search and s.user_id = (select auth.uid());
  return found;
end $$;

create function public.my_stats() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'generated', (select coalesce(sum(generated), 0) from public.usage_daily where user_id = (select auth.uid())),
    'searches',  (select count(*) from public.searches where user_id = (select auth.uid())),
    'favorites', (select count(*) from public.favorites where user_id = (select auth.uid())),
    'saved',     count(*),
    'checked',   count(*) filter (where last_checked_at is not null),
    'available', count(*) filter (where status = 'available_confirmed'),
    'taken',     count(*) filter (where status = 'taken'),
    'invalid',   count(*) filter (where status = 'invalid'),
    'unconfirmed', count(*) filter (where status = 'unconfirmed' and last_checked_at is not null)
  ) from public.results where user_id = (select auth.uid())
$$;

create function public.admin_stats() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'new_users_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'suspended', (select count(*) from public.profiles where is_suspended),
    'generated', (select coalesce(sum(generated), 0) from public.usage_daily),
    'searches', (select count(*) from public.searches),
    'open_reports', (select count(*) from public.reports where status in ('open', 'in_progress')),
    'open_errors', (select count(*) from public.error_logs where resolved_at is null),
    'plans', (select coalesce(jsonb_object_agg(plan_id, n), '{}') from (select plan_id, count(*) n from public.subscriptions group by 1) p),
    'checks_24h', (select coalesce(jsonb_object_agg(k, n), '{}') from (
        select platform::text || ':' || method::text || ':' || status::text k, count(*) n
        from public.checks where created_at > now() - interval '24 hours' group by 1) c),
    'daily', (select jsonb_agg(jsonb_build_object('day', d::date, 'generated', coalesce(u.g, 0), 'checked', coalesce(u.c, 0)) order by d)
      from generate_series((now() at time zone 'utc')::date - 13, (now() at time zone 'utc')::date, interval '1 day') d
      left join (select day, sum(generated) g, sum(checked) c from public.usage_daily
                 where day > (now() at time zone 'utc')::date - 14 group by day) u on u.day = d::date)
  )
$$;

create function public.admin_list_users(p_search text, p_limit int, p_offset int)
returns table (id uuid, email text, display_name text, role text, is_suspended boolean, created_at timestamptz,
               last_sign_in_at timestamptz, plan_id text, generated_today int, checked_today int, total bigint)
language sql stable security definer set search_path = '' as $$
  select p.id, a.email::text, p.display_name, p.role, p.is_suspended, p.created_at, a.last_sign_in_at,
         (public.effective_plan(p.id)).id, coalesce(u.generated, 0), coalesce(u.checked, 0), count(*) over ()
  from public.profiles p
  join auth.users a on a.id = p.id
  left join public.usage_daily u on u.user_id = p.id and u.day = (now() at time zone 'utc')::date
  where p_search = '' or position(lower(p_search) in lower(coalesce(a.email, ''))) > 0
     or position(lower(p_search) in lower(p.display_name)) > 0
  order by p.created_at desc
  limit least(p_limit, 100) offset p_offset
$$;

-- ---------------------------------------------------------------- privileges
-- Start from nothing, then grant exactly what the browser needs.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

grant select on public.plans to anon, authenticated;
grant select on public.profiles, public.subscriptions, public.searches, public.results, public.checks,
  public.favorites, public.activity_log, public.usage_daily, public.reports to authenticated;
grant update (display_name, locale) on public.profiles to authenticated;
grant delete on public.searches, public.results, public.favorites to authenticated;
grant insert (user_id, result_id) on public.favorites to authenticated;
grant execute on function public.my_stats(), public.delete_search(uuid) to authenticated;

-- ---------------------------------------------------------------- row level security
alter table public.plans enable row level security;
alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.searches enable row level security;
alter table public.results enable row level security;
alter table public.checks enable row level security;
alter table public.favorites enable row level security;
alter table public.activity_log enable row level security;
alter table public.usage_daily enable row level security;
alter table public.reports enable row level security;
-- No policies on the tables below: only service_role can reach them.
alter table public.error_logs enable row level security;
alter table public.admin_audit_log enable row level security;
alter table public.app_settings enable row level security;
alter table public.provider_state enable row level security;
alter table public.rate_limits enable row level security;

create policy "plans are public" on public.plans for select to anon, authenticated using (is_active);
create policy "own profile: read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile: update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "own subscription" on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy "own searches: read" on public.searches for select to authenticated using (user_id = (select auth.uid()));
create policy "own searches: delete" on public.searches for delete to authenticated using (user_id = (select auth.uid()));
create policy "own results: read" on public.results for select to authenticated using (user_id = (select auth.uid()));
create policy "own results: delete" on public.results for delete to authenticated using (user_id = (select auth.uid()));
create policy "own checks" on public.checks for select to authenticated using (user_id = (select auth.uid()));
create policy "own favorites: read" on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "own favorites: add" on public.favorites for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own favorites: remove" on public.favorites for delete to authenticated using (user_id = (select auth.uid()));
create policy "own activity" on public.activity_log for select to authenticated using (user_id = (select auth.uid()));
create policy "own usage" on public.usage_daily for select to authenticated using (user_id = (select auth.uid()));
create policy "own reports" on public.reports for select to authenticated using (user_id = (select auth.uid()));
