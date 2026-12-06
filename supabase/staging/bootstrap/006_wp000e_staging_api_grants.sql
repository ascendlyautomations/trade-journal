-- WP-000E: restore API role grants missing after schema-only staging restore.
-- Idempotent; staging project only (apply via wp000e-seed / apply-wp000e-api-grants.sh).
\set ON_ERROR_STOP on

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- profiles: column-level public read (matches 20261001073000 + iOS + slot epoch columns).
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

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> 'profiles'
  LOOP
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated',
      r.tablename
    );
  END LOOP;
END $$;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

SELECT 'wp000e_staging_api_grants applied' AS result;