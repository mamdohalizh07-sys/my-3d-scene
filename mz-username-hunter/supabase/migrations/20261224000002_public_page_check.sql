-- Second TikTok check: reading the public profile page (not an official API).
-- It has its own switch and its own pause, so a refusal there never stops the
-- official check.
alter type public.check_method add value if not exists 'public_page';
alter table public.app_settings add column if not exists tiktok_page_check_enabled boolean not null default true;
alter table public.provider_state add column if not exists page_paused_until timestamptz;
