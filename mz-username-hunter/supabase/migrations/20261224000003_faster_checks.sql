-- Checks now run several at a time, so the site-wide pace is raised with them.
alter table public.app_settings alter column global_checks_per_minute set default 120;
update public.app_settings set global_checks_per_minute = 120 where global_checks_per_minute = 30;
