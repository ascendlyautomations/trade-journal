-- profiles uses column-level SELECT (20261001073000). Appearance prefs are owner-managed
-- and read by WebAppearancePreferencesSync; authenticated clients need SELECT on this column.

grant select (web_appearance_preferences) on table public.profiles to authenticated;