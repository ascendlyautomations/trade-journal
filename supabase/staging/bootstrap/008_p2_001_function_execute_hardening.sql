-- P2-001 closure: narrow authenticated EXECUTE on high-risk public functions.
-- Staging only (vasclfbyzwlhngbiwiaq). Preserves app RPCs; blocks obvious admin/integration defs.
\set ON_ERROR_STOP on

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'
      AND (
        p.proname LIKE 'rpc_v1_admin%'
        OR p.proname = 'rpc_v1_demo_snapshot'
        OR p.proname LIKE 'rpc_v1_ai_%'
        OR p.proname = 'rpc_v1_product_events_ingest'
        OR p.proname LIKE 'rpc_v1_ban_%'
        OR p.proname LIKE 'rpc_v1_unban_%'
      )
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', r.sig);
  END LOOP;
END $$;

SELECT 'p2_001_function_execute_hardening applied' AS result;