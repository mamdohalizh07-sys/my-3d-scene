-- YouTube was dropped before launch. Postgres cannot remove an enum value, so
-- 'youtube' stays in public.platform, unused.
select cron.unschedule('forget-old-youtube-answers');
drop function public.forget_old_youtube_answers();
alter table public.app_settings drop column youtube_check_enabled;
delete from public.provider_state where platform = 'youtube';
