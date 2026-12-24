insert into public.provider_state (platform) values ('youtube') on conflict do nothing;
alter table public.app_settings add column if not exists youtube_check_enabled boolean not null default true;

-- YouTube's developer policies allow keeping data from its API for 30 days at most.
-- Older answers go back to "not checked"; what users recorded themselves stays.
create function public.forget_old_youtube_answers() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.results set status = 'unconfirmed', method = 'none', reason = 'not_checked', last_checked_at = null
  where platform = 'youtube' and method = 'official_api' and last_checked_at < now() - interval '29 days';
  delete from public.checks where platform = 'youtube' and method = 'official_api' and created_at < now() - interval '29 days';
end $$;
revoke all on function public.forget_old_youtube_answers() from public, anon, authenticated;
grant execute on function public.forget_old_youtube_answers() to service_role;
select cron.schedule('forget-old-youtube-answers', '41 2 * * *', 'select public.forget_old_youtube_answers()');
