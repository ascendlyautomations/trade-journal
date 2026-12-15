-- Rollback staging trading preference Free-tier enforcement (vasclfbyzwlhngbiwiaq).

drop trigger if exists trading_preferences_enforce_free_tier on public.trading_preferences;
drop trigger if exists trading_preference_account_overrides_enforce_traxpro
  on public.trading_preference_account_overrides;

drop function if exists public.trading_preferences_enforce_free_tier();
drop function if exists public.trading_preference_account_overrides_enforce_traxpro();