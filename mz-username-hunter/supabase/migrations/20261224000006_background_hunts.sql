-- Hunts that run on the server, so closing the page does not stop them.
-- pg_cron wakes the site while a hunt is running; the site does the work in short turns.
create extension if not exists pg_net;
create extension if not exists pg_cron;

create table public.hunts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  search_id uuid not null references public.searches (id) on delete cascade,
  params jsonb not null,
  target int not null check (target between 1 and 100),
  checked int not null default 0,
  found int not null default 0,
  status text not null default 'running' check (status in ('running', 'done')),
  ending text,   -- why it ended
  waiting text,  -- why it is waiting right now
  lease_until timestamptz not null default now(), -- nobody else may work on it before this
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index hunts_one_running on public.hunts (user_id) where status = 'running';
create index hunts_user_idx on public.hunts (user_id, created_at desc);
create index hunts_search_idx on public.hunts (search_id);

-- Where to wake the site and the secret that proves it. site_url empty = no wake-ups.
create table public.hunt_runner (
  id boolean primary key default true check (id),
  site_url text check (site_url ~ '^https://[^/]+$'),
  secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
insert into public.hunt_runner default values;

-- Hands the hunt that waited longest to one worker for p_seconds.
create function public.claim_hunt(p_seconds int) returns setof public.hunts
language sql security definer set search_path = '' as $$
  update public.hunts set lease_until = now() + make_interval(secs => p_seconds), updated_at = now()
  where id = (
    select id from public.hunts where status = 'running' and lease_until <= now()
    order by updated_at limit 1 for update skip locked)
  returning *;
$$;

-- Counts what the hunt has so far and returns it; no row when it was deleted.
create function public.hunt_progress(p_hunt uuid) returns setof public.hunts
language sql security definer set search_path = '' as $$
  update public.hunts h set checked = c.checked, found = c.found, waiting = null, updated_at = now()
  from (
    select count(*) checked, count(*) filter (where r.status in ('unconfirmed', 'available_confirmed')) found
    from public.results r join public.hunts x on x.search_id = r.search_id
    where x.id = p_hunt and r.last_checked_at is not null) c
  where h.id = p_hunt
  returning h.*;
$$;

create function public.wake_hunts() returns void
language plpgsql security definer set search_path = '' as $$
declare r public.hunt_runner;
begin
  select * into r from public.hunt_runner;
  if r.site_url is null
     or not exists (select 1 from public.hunts where status = 'running' and lease_until <= now()) then
    return;
  end if;
  perform net.http_post(
    url := r.site_url || '/api/jobs/hunts', body := '{}'::jsonb,
    headers := jsonb_build_object('content-type', 'application/json', 'authorization', 'Bearer ' || r.secret),
    timeout_milliseconds := 30000);
end $$;

alter table public.hunts enable row level security;
alter table public.hunt_runner enable row level security;
revoke all on public.hunts, public.hunt_runner from anon, authenticated;
grant all on public.hunts, public.hunt_runner to service_role;
grant select on public.hunts to authenticated;
create policy "own hunts" on public.hunts for select to authenticated using (user_id = (select auth.uid()));
revoke all on function public.claim_hunt(int), public.hunt_progress(uuid), public.wake_hunts() from public, anon, authenticated;
grant execute on function public.claim_hunt(int), public.hunt_progress(uuid) to service_role;

select cron.schedule('wake-hunts', '15 seconds', 'select public.wake_hunts()');
select cron.schedule('trim-cron-log', '17 3 * * *', $$delete from cron.job_run_details where end_time < now() - interval '1 day'$$);
