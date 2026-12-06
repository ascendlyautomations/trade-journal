-- I2-003 / B02 — P1-PROP-001 Prop firm bootstrap owner trade reads
-- Class: Shared security correction (promote to supabase/migrations/ after PO approval).
-- Root cause: rpc_v1_prop_firm_bootstrap is SECURITY INVOKER and selects trades.account_id
-- (text) which is intentionally excluded from authenticated column grants
-- (20260930163000 journal privacy). Staging 007 exacerbates with mismatched grant list.
-- Correction: SECURITY DEFINER with search_path lock; body unchanged; rows limited to auth.uid().
-- Does NOT grant authenticated SELECT on journal columns or restore blanket table SELECT.
\set ON_ERROR_STOP on

BEGIN;

-- Preconditions: function body matches 20261124130000_traxpro_premium_server_enforcement.sql
DO $$
DECLARE
  v_prosecdef boolean;
BEGIN
  SELECT p.prosecdef
  INTO v_prosecdef
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'rpc_v1_prop_firm_bootstrap'
    AND p.pronargs = 0;

  IF v_prosecdef IS NULL THEN
    RAISE EXCEPTION 'rpc_v1_prop_firm_bootstrap() not found';
  END IF;
END $$;

ALTER FUNCTION public.rpc_v1_prop_firm_bootstrap()
  SECURITY DEFINER
  SET search_path = public, pg_temp;

COMMENT ON FUNCTION public.rpc_v1_prop_firm_bootstrap() IS
  'Prop Firm bootstrap; TraxPro required when entitlement enforcement is on. SECURITY DEFINER: reads owner trades.account_id without widening authenticated column grants.';

REVOKE ALL ON FUNCTION public.rpc_v1_prop_firm_bootstrap() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rpc_v1_prop_firm_bootstrap() TO authenticated;

COMMIT;

-- Verification:
--   primary_pro: rpc_v1_prop_firm_bootstrap() — expect data.trades array (prop-linked account_id rows).
--   staging:e2-001-verify — prop_firm_bootstrap.ok true; anchors unchanged.
-- Negative:
--   User B calls rpc — trades payload must not include User A rows (function filters user_id = auth.uid()).
--   Direct SELECT trades.account_id as authenticated — still denied (column grant unchanged).

-- Rollback:
-- ALTER FUNCTION public.rpc_v1_prop_firm_bootstrap() SECURITY INVOKER SET search_path = public, pg_temp;
-- (Restores permission-denied on staging/production without column grant widening.)