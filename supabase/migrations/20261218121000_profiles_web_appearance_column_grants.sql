-- Superseded by 20261218122000_profiles_web_appearance_owner_read.sql (owner RPC read).
-- Retained for migration ordering where 121210 was already applied on staging before 122000.

grant select (web_appearance_preferences) on table public.profiles to authenticated;