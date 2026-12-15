-- P2-001: Staging-only API hardening (replaces blanket 006 table grants).
-- Idempotent. Apply only on staging vasclfbyzwlhngbiwiaq via apply-p2-001-hardening.sh
--
-- Fixes: 006 re-granted table-level SELECT on public.trades, bypassing column privacy
-- from 20260930163000_trades_authenticated_journal_privacy.sql.
\set ON_ERROR_STOP on

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- —— profiles (unchanged from 006 — column-safe public read) ——
REVOKE SELECT ON TABLE public.profiles FROM anon, authenticated;

GRANT SELECT (
  id, name, username, created_at, bio, avatar_url, is_private, trading_style, experience,
  is_pro, subscription_status, referred_by, referral_count, started_trading, trading_model,
  max_drawdown_limit, referral_code, is_banned, banned_reason, banned_at, banned_by,
  onboarding_completed, has_used_csv_import, trial_end, current_period_end, cancel_at_period_end,
  has_used_initial_import, primary_market, username_change_count, trader_type, is_beta_tester,
  has_seen_getting_started_intro, has_seen_onboarding_complete_popup, beta_signup_notified_at,
  cancel_at, has_email_password, use_free_tier, last_csv_import_at, creator_access, creator_code,
  creator_granted_at, early_access_enrolled_at, early_access_started_at, early_access_ends_at,
  early_access_status, early_access_campaign_id, early_access_enrollment_source, signup_flow_source,
  lifetime_access_source, lifetime_access_granted_at, dm_privacy, tradovate_login_import_reminder_opt_out,
  free_plan_trade_slots_epoch, free_plan_trade_slots_confirmed_epoch,
  ios_contextual_tour_dismissed_version, ios_post_onboarding_plan_acknowledged_at
) ON TABLE public.profiles TO anon, authenticated;

GRANT INSERT, UPDATE ON TABLE public.profiles TO authenticated;

-- —— trades (restore production column boundary + owner DML) ——
REVOKE ALL ON TABLE public.trades FROM authenticated;
REVOKE SELECT ON TABLE public.trades FROM anon;

GRANT SELECT (
  id,
  user_id,
  created_at,
  date,
  trade_date,
  pnl,
  rr,
  points,
  contracts,
  session,
  ticker,
  direction,
  public_description,
  is_public,
  is_pinned,
  image_url,
  image_crop,
  image_display_mode,
  entry_time,
  exit_time,
  entry_price,
  exit_price,
  duration_seconds,
  duration_text,
  account_type,
  mode,
  trade_mode,
  trade_type,
  timeframe,
  market_condition,
  first_published_at,
  copy_trading_group_id,
  copied_account_ids
) ON TABLE public.trades TO anon, authenticated;

GRANT INSERT, UPDATE, DELETE ON TABLE public.trades TO authenticated;

-- —— other public tables: replace 006 blanket grant with explicit DML (RLS enforced) ——
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename NOT IN ('profiles', 'trades')
  LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM authenticated', r.tablename);
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated',
      r.tablename
    );
  END LOOP;
END $$;

-- RPC execution: do NOT grant EXECUTE ON ALL FUNCTIONS (overrides per-function REVOKEs).
-- After 007 table/column grants, run:
--   009_entitlement_phase1_function_execute_allowlist.sql
-- or apply migration 20261213120000_entitlement_security_phase1.sql.

SELECT 'p2_001_staging_api_hardening applied (function EXECUTE: use 009 or entitlement_security_phase1)' AS result;