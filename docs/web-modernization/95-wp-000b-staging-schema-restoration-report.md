# WP-000B — Controlled Staging Schema Restoration

**Date:** 2025-12-02  
**Status:** **Complete (2025-12-02)** — schema restore + hardening on `vasclfbyzwlhngbiwiaq`. Platform alignment: **WP-000C** ([96](./96-staging-schema-parity-verification.md)).  
**Production (read-only):** `fobudrkniacatvilbofw`  
**Authorized staging branch:** `staging` → `vasclfbyzwlhngbiwiaq` (`https://vasclfbyzwlhngbiwiaq.supabase.co`)  
**Legacy staging project (`hxlcvffvyadlxcsqxxoy`):** **not** the authorized restore target.

**Prior work:** [WP-000](./90-wp-000-staging-isolation-report.md), [WP-000A](./94-wp-000a-staging-branch-schema-recovery-investigation.md) (investigation only).

---

## Executive summary

| Area | Result |
|------|--------|
| Production unchanged | **Yes** — only read-only MCP SQL and script dry-run; no `pg_dump` executed |
| Staging schema restoration | **Not performed** — missing `TRADETRAXS_*_DATABASE_URL` in operator environment |
| Staging hardening | **Not performed** — depends on restore |
| Baseline verification (`run-verify.sh`) | **Not performed** |
| Staging ready for app traffic | **No** |

**Blocker:** Operator must configure local Postgres URLs (see §3). MCP dashboard SQL cannot replace `pg_dump` / `psql -f` restore for full DDL parity.

---

## 1. Authorized environments (verified)

| Role | Ref | Notes |
|------|-----|--------|
| Production | `fobudrkniacatvilbofw` | Read-only export only |
| Staging branch | `vasclfbyzwlhngbiwiaq` | Sole authorized restore target for this package |
| Not authorized | `hxlcvffvyadlxcsqxxoy` | Full-clone legacy; scripts default allowlist still points here — **override required** |

---

## 2. Preflight safety verification

### 2.1 Branch provisioning (Supabase MCP)

| Field | Value |
|-------|--------|
| Branch `staging` status | `MIGRATIONS_FAILED` |
| Preview health | `ACTIVE_HEALTHY` |
| `with_data` | `false` |
| GitHub sync | Not configured (per PO) |
| Parent ref | `fobudrkniacatvilbofw` |

### 2.2 Database inventory (read-only SQL)

| Metric | Production | Staging (`vasclfbyzwlhngbiwiaq`) |
|--------|------------|----------------------------------|
| `public` base tables | **141** | **0** |
| `auth.users` count | **78** (prod customers — not copied) | **0** |
| `schema_migrations` rows | **119** (max `20261128002903`) | **0** |
| `public` functions (approx.) | **464** | **0** |

Staging contains **no production user records** (pre-restore).

### 2.3 Local tooling

| Tool | Version / result |
|------|------------------|
| `pg_dump` | PostgreSQL **18.6** |
| `psql` | PostgreSQL **18.6** |
| `supabase` CLI | **Not on PATH**; `npx supabase@3.5.0` available |
| `supabase/staging/.env.local` | **Missing** |
| `TRADETRAXS_PRODUCTION_DATABASE_URL` | **Unset** in shell |
| `TRADETRAXS_STAGING_DATABASE_URL` | **Unset** in shell |
| `supabase/staging/artifacts/` | No export files (gitignored tree empty except `.gitignore`) |

### 2.4 Script guard review

- **`project-guard.sh`:** Default `TRADETRAXS_ALLOWED_STAGING_PROJECT_REF=hxlcvffvyadlxcsqxxoy`. For this package, set **`TRADETRAXS_ALLOWED_STAGING_PROJECT_REF=vasclfbyzwlhngbiwiaq`** (supported override; does not weaken production blocklist).
- **`export-production-schema.sh`:** Fails closed without production URL; requires live ref `fobudrkniacatvilbofw`; sets `PGOPTIONS` with `default_transaction_read_only=on`; schema-only; excludes `vault`, `supabase_migrations`, `storage.objects` rows in managed dump path.
- **`restore-staging-schema.sh`:** Requires `TRADETRAXS_ENV=staging`; live identity check; applies application + platform SQL + `001_storage_buckets.sql`. **Does not** invoke `post-restore-hardening.sql` (see §7).

**Executed (safe, no credentials):**

```bash
pg_dump --version
psql --version
./supabase/staging/scripts/export-production-schema.sh
# → error: set TRADETRAXS_PRODUCTION_DATABASE_URL (read-only role)
```

---

## 3. Secure local configuration (product owner — not in chat)

Create **`supabase/staging/.env.local`** (gitignored) for **staging restore/verify only**:

```bash
TRADETRAXS_ENV=staging
LOADTEST_ENV=staging

# Required guard override for authorized branch (do not change repo default in project-guard.sh):
TRADETRAXS_ALLOWED_STAGING_PROJECT_REF=vasclfbyzwlhngbiwiaq
TRADETRAXS_STAGING_PROJECT_REF=vasclfbyzwlhngbiwiaq

# Staging direct Postgres or session pooler — must resolve live to vasclfbyzwlhngbiwiaq
TRADETRAXS_STAGING_DATABASE_URL=postgresql://postgres.vasclfbyzwlhngbiwiaq:***@db.vasclfbyzwlhngbiwiaq.supabase.co:5432/postgres?sslmode=require
```

**Production export URL — set in shell only** (do **not** store in `.env.local` if that file sets `TRADETRAXS_ENV=staging`):

1. Supabase Dashboard → **Production** → Database → use a **read-only** role if available, else postgres with `TRADETRAXS_EXPORT_ALLOW_WRITE_CAPABLE_ROLE=yes` only after PO accepts write-capable export guard override.
2. Prefer **direct** `db.fobudrkniacatvilbofw.supabase.co` with `sslmode=require` for schema export (read-only transaction flag).

```bash
unset TRADETRAXS_ENV LOADTEST_ENV
export TRADETRAXS_PRODUCTION_DATABASE_URL='postgresql://postgres.fobudrkniacatvilbofw:***@db.fobudrkniacatvilbofw.supabase.co:5432/postgres?sslmode=require'
export PGOPTIONS='-c default_transaction_read_only=on'
```

Optional artifact copy **outside** the repo after export:

```bash
TS=$(date -u +%Y%m%dT%H%M%SZ)
DEST="/tmp/tradetraxs-wp000b-$TS"
mkdir -p "$DEST"
cp supabase/staging/artifacts/schema_*.sql supabase/staging/artifacts/BASELINE_SNAPSHOT.json "$DEST"
```

---

## 4. Planned execution sequence (after credentials)

**Pre-restore side-effect grep** on artifacts (see [97](./97-staging-side-effect-isolation-assessment.md)) — **STOP** if production URLs or active `cron.schedule` / `net.http` **data** appear in dumps.

```bash
# 1) Export (production read-only)
unset TRADETRAXS_ENV LOADTEST_ENV
export TRADETRAXS_PRODUCTION_DATABASE_URL='…'
export PGOPTIONS='-c default_transaction_read_only=on'
./supabase/staging/scripts/export-production-schema.sh

# Verify subprocess inherits read-only (script sets PGOPTIONS):
psql "$TRADETRAXS_PRODUCTION_DATABASE_URL" -X -Atqc "SHOW default_transaction_read_only;"  # expect on

# 2) Restore (staging only)
export TRADETRAXS_ALLOWED_STAGING_PROJECT_REF=vasclfbyzwlhngbiwiaq
source supabase/staging/.env.local   # TRADETRAXS_ENV=staging + staging URL
./supabase/staging/scripts/restore-staging-schema.sh

# 3) Hardening (manual — not wired into restore-staging-schema.sh)
psql "$TRADETRAXS_STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/staging/scripts/full-clone/post-restore-hardening.sql

# 4) Verify
./supabase/staging/scripts/run-verify.sh baseline
```

**Not in scope for WP-000B:** `forward_migrations.manifest` apply, `seed-staging-reference.sh`, Vercel, test users.

---

## 5. Production schema export (not run)

Requirements were reviewed in `export-production-schema.sh`. When run:

- Schema-only split: `public` + `demo` → `artifacts/schema_application.sql`; filtered `auth`/`storage` hooks → `schema_platform_custom.sql`.
- Artifact validators reject `COPY`, customer `INSERT`, vault secrets.
- `supabase_migrations` history **not** exported (staging ledger remains empty until forward apply is separately approved).

---

## 6. Schema restoration (not run)

Destination must live-resolve to **`vasclfbyzwlhngbiwiaq`** immediately before `restore-staging-schema.sh`.

---

## 7. Staging hardening (not run)

`post-restore-hardening.sql`:

- Sets `broker_integration_*` auto-sync off / listener stopped.
- Unschedules all `cron.job` rows if `pg_cron` exists.

**Gap:** `restore-staging-schema.sh` does **not** call hardening (unlike `full-clone/restore-staging-database.sh`). Operators **must** run hardening explicitly after restore.

---

## 8. Baseline verification (not run)

`run-verify.sh baseline` requires staging URL and successful restore. Expected checks: core tables, signup trigger, RLS on all `public` tables, storage buckets — see `supabase/staging/verify/schema_verification.sql`.

Post-restore parity report: [96](./96-staging-schema-parity-verification.md) (pending restore).

---

## 9. Forward migrations (assessment only)

Baseline export at ledger max **`20261128002903`** should subsume production DDL through that version. Repo contains **18** migration files with timestamp **>** ledger max (Web V2 / feed / AI coach) — proposed in [98](./98-proposed-staging-forward-migration-manifest.md). **Not applied** in WP-000B.

Stale repo artifacts: `forward_migrations.manifest` and `BASELINE_SNAPSHOT.json` template in export script still cite **20261024042226** — refresh after successful export.

---

## 10. Reference data

`bootstrap/002_staging_reference_seed.sql` — placeholders only; no production copy. Baseline migrations already define rate limits, monetization defaults, official rooms. **No seed executed.**

---

## 11. Branch lifecycle

- Branch likely remains **`MIGRATIONS_FAILED`** after manual restore until platform migration state is repaired or branch is recreated; manual DDL is **not** reflected in branch migration UI.
- **Do not** enable GitHub branch sync, reset, rebase, or merge on the Supabase branch without a plan — platform operations can **overwrite** manual schema.
- **Recommended maintenance:** Treat staging schema as **operator-owned baseline** + documented forward manifest; re-verify after any Supabase branch operation; consider pinning “manual baseline” in internal runbook.

---

## 12. Final verification matrix (this package)

| Check | Status |
|-------|--------|
| Production unchanged | **Pass** (read-only inspection only) |
| Staging schema restoration | **Fail / not run** (credentials) |
| Application schema parity | **Not tested** |
| RPC parity | **Not tested** |
| Security policy parity | **Not tested** |
| Storage readiness | **Not tested** |
| Realtime readiness | **Not tested** |
| External side-effect isolation | **Pre-assessment only** ([97](./97-staging-side-effect-isolation-assessment.md)) |
| Migration lifecycle stability | **Documented** — `MIGRATIONS_FAILED` |
| Remaining Web V2 DB deps | **18 repo migrations** ahead of prod ledger ([98](./98-proposed-staging-forward-migration-manifest.md)) |

**Staging is not ready for application traffic.**

---

## 13. Errors, workarounds, blockers

| ID | Description |
|----|-------------|
| BLK-WP000B-001 | No local `TRADETRAXS_PRODUCTION_DATABASE_URL` / `TRADETRAXS_STAGING_DATABASE_URL` — export/restore impossible from this agent session |
| BLK-WP000B-002 | `project-guard.sh` default staging ref is legacy clone — require env override for every staging script invocation |
| GAP-WP000B-001 | Schema restore script omits automatic post-restore hardening |
| DOC-WP000B-001 | `SIDE_EFFECT_GATES.md` still references `hxlcvffvyadlxcsqxxoy` in dashboard checklist title |

---

## 14. Stop condition

Per PO brief: **STOP** here. No production mutations, forward migrations, test accounts, Vercel changes, commits, or deploys.

**Next step for PO:** Provide local DB URLs per §3, re-run WP-000B execution segment (§4), then review updated 96–98 with post-restore evidence.