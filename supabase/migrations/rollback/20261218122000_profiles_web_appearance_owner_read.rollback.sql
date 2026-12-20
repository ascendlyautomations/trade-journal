revoke all on function public.profile_web_appearance_preferences_for_owner() from authenticated;
drop function if exists public.profile_web_appearance_preferences_for_owner();
grant select (web_appearance_preferences) on table public.profiles to authenticated;