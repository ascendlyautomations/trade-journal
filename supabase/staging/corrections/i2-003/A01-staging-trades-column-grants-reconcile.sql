-- I2-003 / A01 — Staging-only trades column grants reconcile
-- Issue: P2-001 staging hardening (007) omits source_account_id vs production 20261005170000.
-- Prop firm fix (B02) uses SECURITY DEFINER; this file restores production-aligned invoker column boundary.
-- Target: staging vasclfbyzwlhngbiwiaq only.
-- Preconditions: 007_p2_001_staging_api_hardening applied (REVOKE ALL on trades for authenticated).
\set ON_ERROR_STOP on

BEGIN;

REVOKE ALL ON TABLE public.trades FROM authenticated;
REVOKE SELECT ON TABLE public.trades FROM anon;

-- Mirror supabase/migrations/20261005170000_profile_tab_trades_v2_restore_privileged_pagination.sql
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
  copied_account_ids,
  source_account_id
) ON TABLE public.trades TO anon;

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
  copied_account_ids,
  source_account_id
) ON TABLE public.trades TO authenticated;

GRANT INSERT, UPDATE, DELETE ON TABLE public.trades TO authenticated;

COMMIT;

-- Verification (authenticated session, read-only):
-- SELECT has_column_privilege('authenticated','public.trades','source_account_id','SELECT');
-- SELECT has_column_privilege('authenticated','public.trades','account_id','SELECT');  -- expect false
-- SELECT has_column_privilege('authenticated','public.trades','notes','SELECT');         -- expect false

-- Rollback (re-apply 007 trades section only — not recommended; breaks production parity):
-- Re-run supabase/staging/bootstrap/007_p2_001_staging_api_hardening.sql trades block.