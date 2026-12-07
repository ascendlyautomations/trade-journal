-- P3-001: Restore service_role privileges on staging (production-parity, per-table).
-- Matches hosted Supabase: service_role DML on application tables created under public/demo.
-- Does NOT alter anon/authenticated grants, RLS, or default privileges.
-- Apply ONLY on vasclfbyzwlhngbiwiaq via apply-p3-001-service-role-grants.sh
\set ON_ERROR_STOP on

GRANT USAGE ON SCHEMA public TO service_role;
GRANT USAGE ON SCHEMA demo TO service_role;

-- public: one explicit grant per base table (no ALL TABLES / no ALTER DEFAULT PRIVILEGES).
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename
  LOOP
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO service_role',
      r.tablename
    );
  END LOOP;
END $$;

-- demo: established in 20261003022528_demo_snapshot.sql
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'demo'
    ORDER BY tablename
  LOOP
    EXECUTE format('GRANT ALL ON TABLE demo.%I TO service_role', r.tablename);
  END LOOP;
END $$;

-- Sequences required for server-side inserts (public + demo).
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT sequence_schema, sequence_name
    FROM information_schema.sequences
    WHERE sequence_schema IN ('public', 'demo')
    ORDER BY 1, 2
  LOOP
    EXECUTE format(
      'GRANT USAGE, SELECT ON SEQUENCE %I.%I TO service_role',
      r.sequence_schema,
      r.sequence_name
    );
  END LOOP;
END $$;

-- Re-assert WP-000C integration config restrictions (idempotent).
REVOKE INSERT, UPDATE, DELETE ON TABLE private.livekit_outbox_processor_config
  FROM public, anon, authenticated, service_role;
REVOKE INSERT, UPDATE, DELETE ON TABLE private.weekly_report_push_config
  FROM public, anon, authenticated, service_role;
GRANT SELECT ON TABLE private.livekit_outbox_processor_config TO postgres, service_role;
GRANT SELECT ON TABLE private.weekly_report_push_config TO postgres, service_role;

SELECT 'p3_001_service_role_table_privileges applied' AS result;