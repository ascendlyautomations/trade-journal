-- Owner-only read for web appearance JSON (column SELECT on other users' rows must not leak prefs).

revoke select (web_appearance_preferences) on table public.profiles from authenticated;

create or replace function public.profile_web_appearance_preferences_for_owner()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.web_appearance_preferences
  from public.profiles p
  where p.id = auth.uid();
$$;

comment on function public.profile_web_appearance_preferences_for_owner() is
  'Returns web_appearance_preferences for auth.uid() only. Replaces direct column SELECT for cloud sync.';

revoke all on function public.profile_web_appearance_preferences_for_owner() from public;
grant execute on function public.profile_web_appearance_preferences_for_owner() to authenticated;