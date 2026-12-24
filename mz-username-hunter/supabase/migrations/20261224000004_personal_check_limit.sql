-- A daily check limit for one person, on top of their plan. NULL = plan limit.
-- Only the server role can write it; it counts while the subscription is active.
alter table public.subscriptions add column if not exists check_limit_override int
  check (check_limit_override between 0 and 100000);

create or replace function public.effective_plan(p_user uuid) returns public.plans
language sql stable security definer set search_path = '' as $$
  with s as (
    select plan_id, check_limit_override from public.subscriptions
    where user_id = p_user and status = 'active'
      and (current_period_end is null or current_period_end > now())
  )
  select p.id, p.name_ar, p.name_en, p.price_monthly, p.currency, p.daily_generate_limit,
         coalesce((select check_limit_override from s), p.daily_check_limit),
         p.max_batch, p.max_favorites, p.is_active, p.sort_order, p.updated_at
  from public.plans p
  where p.id = coalesce((select plan_id from s), 'free')
$$;
