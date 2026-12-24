-- 1,000,000 a day is more than the site-wide pace can ever reach, so it means "no limit".
alter table public.subscriptions drop constraint if exists subscriptions_check_limit_override_check;
alter table public.subscriptions add constraint subscriptions_check_limit_override_check
  check (check_limit_override between 0 and 1000000);
