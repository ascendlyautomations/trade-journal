-- I2-003 / A02 — Staging-only trades_public_read EXECUTE path
-- Issue: P1-PROF-001 — rpc_v1_profile_bootstrap (SECURITY INVOKER) reads trades_public_read;
-- staging schema restore + 006/007 never granted SELECT on the view (pg_tables loop skips views).
-- Target: staging vasclfbyzwlhngbiwiaq only.
\set ON_ERROR_STOP on

BEGIN;

GRANT SELECT ON public.trades_public_read TO anon, authenticated;

COMMIT;

-- Positive verify (as primary_pro JWT):
--   rpc_v1_profile_bootstrap(p_identifier := '<primary_uuid>', p_initial_tab := 'trades', ...)
-- Negative verify (free_trader JWT):
--   SELECT * FROM trades_public_read WHERE user_id = '<other>' AND is_public = false LIMIT 1;  -- RLS / empty

-- Rollback:
-- REVOKE SELECT ON public.trades_public_read FROM anon, authenticated;