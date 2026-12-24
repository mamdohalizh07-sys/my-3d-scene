-- A hunt counts only names with no account at all. "No public profile" is left out:
-- it is the answer when the second look failed, and most such names are private accounts.
create or replace function public.hunt_progress(p_hunt uuid) returns setof public.hunts
language sql security definer set search_path = '' as $$
  update public.hunts h set checked = c.checked, found = c.found, waiting = null, updated_at = now()
  from (
    select count(*) checked, count(*) filter (where r.status = 'available_confirmed' or (r.status = 'unconfirmed' and r.reason = 'no_account_found')) found
    from public.results r join public.hunts x on x.search_id = r.search_id
    where x.id = p_hunt and r.last_checked_at is not null) c
  where h.id = p_hunt
  returning h.*;
$$;
