# P3-001 — Staging service_role table privileges

**Project:** `vasclfbyzwlhngbiwiaq` (staging only)  
**Status:** Awaiting PO approval — do **not** apply without explicit sign-off.

## Problem

After schema-only restore + `006_wp000e_staging_api_grants.sql` + `007_p2_001_staging_api_hardening.sql`, `authenticated` / `anon` API access was restored, but **no `public` table privileges were granted to `service_role`**. PostgREST still enforces table-level GRANTs for the service role key (RLS is bypassed, privileges are not).

## Verification (before apply)

```bash
node supabase/staging/scripts/p3-001-service-role-probe.mjs
# expect exit 1 and 42501 on REST probes until correction is applied
```

Optional SQL (as `postgres`):

```sql
SELECT count(*) FROM information_schema.role_table_grants
 WHERE grantee = 'service_role' AND table_schema = 'public';
-- expect ~0 before correction
```

## Apply (after approval)

```bash
./supabase/staging/scripts/apply-p3-001-service-role-grants.sh
```

Re-run the probe; expect exit 0.

## Rollback

```bash
psql "$TRADETRAXS_STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/staging/corrections/p3-001/002_rollback_service_role_table_privileges.sql
```

## Justification

- Does **not** change RLS, `anon`, or `authenticated` grants.
- Restores the **server-only** role used by Next.js route handlers, cron workers, and push pipelines — same contract as an intact Supabase-hosted project where `service_role` can access application tables.
- `008_p2_001_function_execute_hardening.sql` already grants `EXECUTE` on functions to `service_role`; this correction completes the pairing with table access lost during staging bootstrap.