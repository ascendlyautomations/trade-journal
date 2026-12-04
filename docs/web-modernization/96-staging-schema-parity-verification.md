# 96 — Staging Schema Parity Verification

**Date:** 2025-12-02  
**Package:** WP-000B / WP-000C  
**Staging target:** `vasclfbyzwlhngbiwiaq`  
**Status:** **Baseline restored + WP-000C platform alignment — `run-verify.sh baseline` PASS (2025-12-02)**

Parent report: [95-wp-000b-staging-schema-restoration-report.md](./95-wp-000b-staging-schema-restoration-report.md).

---

## 1. Purpose

Compare production application schema to staging after controlled schema-only restore, distinguishing **intentional staging safety differences** from **accidental drift**.

---

## 2. Pre-restore inventory (read-only, MCP)

Captured **before** any restore attempt.

| Dimension | Production `fobudrkniacatvilbofw` | Staging `vasclfbyzwlhngbiwiaq` | Δ |
|-----------|-----------------------------------|--------------------------------|---|
| `public` base tables | 141 | 0 | −141 |
| `public` functions | 464 | 0 | −464 |
| `auth.users` rows | 78 | 0 | OK (no prod users on staging) |
| Migration ledger rows | 119 | 0 | Expected until forward apply approved |
| Branch status | `main` healthy | `MIGRATIONS_FAILED` | Platform migration path failed |

**Production customer data on staging:** **None** (pre-restore).

---

## 3. Planned post-restore verification (not executed)

### 3.1 Automated baseline

```bash
export TRADETRAXS_ALLOWED_STAGING_PROJECT_REF=vasclfbyzwlhngbiwiaq
# shell loads supabase/staging/.env.local (TRADETRAXS_ENV=staging)
./supabase/staging/scripts/run-verify.sh baseline
```

`schema_verification.sql` asserts:

- Required legacy tables (`profiles`, `trades`, `accounts`, `rooms`, …)
- `public.handle_new_user()` + `auth.on_auth_user_created`
- RLS enabled on all `public` relations
- Required storage buckets (avatars, screenshots, reels, …)

### 3.2 Production vs staging comparison queries (read-only)

Run on **both** environments after restore (aggregate / catalog only):

```sql
-- Table inventory
select table_name from information_schema.tables
where table_schema = 'public' and table_type = 'BASE TABLE'
order by 1;

-- RLS policy count per table
select tablename, count(*) as policies
from pg_policies where schemaname = 'public'
group by 1 order by 1;

-- RPC / function signatures (public)
select p.proname, pg_get_function_identity_arguments(p.oid) as args
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prokind in ('f','p')
order by 1, 2;

-- Extensions
select extname from pg_extension order by 1;

-- Realtime publication (if configured)
select * from pg_publication_tables where pubname = 'supabase_realtime';
```

**Pass criteria:** Staging catalog matches production for application objects exported in baseline; documented exceptions only.

### 3.3 Intentional staging differences (expected after hardening)

| Area | Expected staging delta |
|------|-------------------------|
| `cron.job` rows | Empty or unscheduled after hardening |
| `broker_integration_*` | `auto_sync_enabled = false`, listeners stopped |
| Row data | Empty customer tables (schema-only restore) |
| `supabase_migrations.schema_migrations` | Empty or forward-only rows after approved apply |
| Auth users | Zero production users |
| Vault / Stripe / broker tokens | No production secrets |

---

## 4. Results (post WP-000B restore + WP-000C alignment)

| Check | Result |
|-------|--------|
| `run-verify.sh baseline` | **Pass** — verification stamp written |
| `public` tables | **141** (unchanged from restore) |
| `demo` tables | **19** |
| `public` functions | **464** |
| `public` RLS policies | **432**; all `public` relations RLS-on |
| Storage buckets | **12** verify buckets + `ai-coach-attachments` (prod parity) |
| Storage RLS policies | **49** (production catalog via read-only MCP) |
| `supabase_realtime` tables | **38** (production membership set; not all 141 tables) |
| `auth.users` / `storage.objects` | **0** / **0** |
| Auth hooks | `handle_new_user` + `on_auth_user_created` present |

### 4.1 Intentional staging differences

| Area | Staging |
|------|---------|
| Row data | Empty customer tables |
| `private.*` config rows | **None**; INSERT/UPDATE/DELETE revoked on config tables |
| `pg_cron` | Extension absent on branch; no scheduled jobs |
| `schema_migrations` | Not forward-applied (18 migrations pending PO approval) |
| Production storage legacy policies | Copied (including dashboard-era permissive SELECT/INSERT) — matches prod catalog, not tightened |

---

## 5. Unresolved blockers

- **MF-016 / SEC-ENV-001:** Vercel Preview + app env wiring still unverified (out of WP-000C SQL scope).
- **Dashboard webhooks / Auth email sink:** manual staging dashboard audit still required (`SIDE_EFFECT_GATES.md`).
- **`set_weekly_report_push_config`:** EXECUTE revoked for `PUBLIC`/`anon`/`authenticated`/`service_role` on staging (`005_wp000c_staging_integration_isolation.sql`); postgres owner only until PO re-authorizes wiring.
- Forward migrations (`98-proposed-staging-forward-migration-manifest.md`) **not applied**.