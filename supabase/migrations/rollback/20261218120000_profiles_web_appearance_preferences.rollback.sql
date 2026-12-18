drop trigger if exists profiles_validate_web_appearance_preferences_trigger on public.profiles;
drop function if exists public.profiles_validate_web_appearance_preferences();
alter table public.profiles drop column if exists web_appearance_preferences;