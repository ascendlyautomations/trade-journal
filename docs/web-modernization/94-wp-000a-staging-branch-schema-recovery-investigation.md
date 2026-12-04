# WP-000A — Empty Supabase Staging Branch Recovery (Investigation)

**Date:** 2025-12-02  
**Status:** **Investigation complete — restoration NOT executed**  
**Production (read-only):** `fobudrkniacatvilbofw`  
**Parent project:** `fobudrkniacatvilbofw`  
**Staging preview branch:** `staging` → **`vasclfbyzwlhngbiwiaq`** (`https://vasclfbyzwlhngbiwiaq.supabase.co`)  

**Legacy doc target (`hxlcvffvyadlxcsqxxoy`) is a separate full-clone project.** The PO-created **Supabase branching** preview should be recovered **on `vasclfbyzwlhngbiwiaq`** unless Ops explicitly chooses the legacy project instead.

---

## 1. Provisioning status (verified)

| Field | Value | Evidence |
|-------|--------|----------|
| Branch name | `staging` | Supabase MCP `list_branches` |
| Branch project ref | `vasclfbyzwlhngbiwiaq` | MCP |
| Parent ref | `fobudrkniacatvilbofw` | MCP `parent_project_ref` |
| `with_data` | **false** | MCP |
| Branch status | **`MIGRATIONS_FAILED`** | MCP |
| Preview project health | `ACTIVE_HEALTHY` | MCP |
| GitHub sync | **Not configured** (per PO) | — |
| Staging `schema_migrations` | **empty** | MCP `list_migrations` on `vasclfbyzwlhngbiwiaq` |
| Staging `public` tables | **none** | MCP `list_tables` — only `auth.*` + `storage.*` platform shells |
| Production `public` tables | **~120+** application tables | MCP `list_tables` on `fobudrkniacatvilbofw` |

---

## 2. Why the staging branch has no application tables

1. **Preview branch was created without data** (`with_data: false`) — correct for schema-only staging.
2. **No successful migration apply** — branch `MIGRATIONS_FAILED`; migration history on the branch is **empty**.
3. **GitHub / CLI migration sync did not run** — without a successful Supabase branch migration pipeline, the branch never received `public` DDL from parent or repo.
4. **Empty `public` is expected** until either:
   - Supabase successfully **replays parent schema** onto the branch (platform operation), or
   - Operators run the repo’s **schema-only production export → staging restore** flow (recommended below).

**Do not “fix” this by blindly running all 512 files in `supabase/migrations/`** — see [MIGRATION_BASELINE.md](../../supabase/staging/docs/MIGRATION_BASELINE.md): many core tables have **no `CREATE TABLE` in repo migrations**; greenfield replay **fails**.

---

## 3. Production schema vs repository migration history

| Source | Count / snapshot |
|--------|------------------|
| Repo SQL files | **512** under `supabase/migrations/` |
| Production Supabase migration ledger (dashboard) | **~130** versions (MCP sample); max seen **`20261128002903`** `profile_insights_engagement_schema_audit` |
| Documented baseline audit (2026-10-26) | **97** ledger rows; max `20261024042226` — **stale**; re-query before export |

**Relationship:**

- Production DDL = **legacy untracked SQL** + **ledger migrations** + occasional **out-of-band objects** (triggers, one-off fixes).
- Repo files **≠** 1:1 ledger rows (duplicates, republished timestamps, `skip:` entries in manifest).
- **`forward_migrations.manifest`** lists **forward-only** SQL to apply **after** a production schema baseline — not the full repo tree.

Before restoration execution, refresh manifest using:

```sql
-- READ-ONLY on production (Dashboard SQL or read-only role)
select version, name
from supabase_migrations.schema_migrations
order by version desc
limit 20;
```

Compare max `version` to repo filenames **newer than** max — only those **not already represented in the pg_dump baseline** go in the manifest (or re-export baseline if prod moved forward).

---

## 4. Recommended recovery strategy (simplest reliable)

**Reuse the existing `staging` branch (`vasclfbyzwlhngbiwiaq`).** No new Supabase project required.

**Approach:** **Production schema-only `pg_dump` (read-only) → restore into branch Postgres URL → idempotent storage buckets → verify → forward-only manifest → optional reference seed.**

This matches `supabase/staging/scripts/export-production-schema.sh` + `restore-staging-schema.sh` + `docs/MIGRATION_BASELINE.md`.

**Not recommended:**

- Replaying 512 migrations on empty DB.
- Full production **data** clone for web RTV (use only if PO explicitly needs prod-like rows — separate package).
- Merging the Supabase **branch into production** (forbidden).

**Optional platform path (PO verify in Dashboard):** Supabase → Project → Branches → `staging` → **Reset / Rebase schema from parent** (if offered). If that succeeds without data copy, still run **`run-verify.sh`** and side-effect gates. If it fails again, use pg_dump path below.

---

## 5. Production safety checks (mandatory before any command)

Run **every** check before export:

```bash
# From repo root — requires libpq (brew install libpq)
export TRADETRAXS_PRODUCTION_PROJECT_REF=fobudrkniacatvilbofw
# Use production DIRECT connection string from Dashboard → Production → Database
# Prefer read-only role if available; else session read-only:
export PGOPTIONS="-c default_transaction_read_only=on"
export TRADETRAXS_PRODUCTION_DATABASE_URL='postgresql://postgres.fobudrkniacatvilbofw:***@db.fobudrkniacatvilbofw.supabase.co:5432/postgres'

# Live ref must be production (script enforces)
./supabase/staging/scripts/lib/project-guard.sh  # sourced by export script
psql "$TRADETRAXS_PRODUCTION_DATABASE_URL" -c '\conninfo'
psql "$TRADETRAXS_PRODUCTION_DATABASE_URL" -c 'show transaction_read_only'
```

`export-production-schema.sh` additionally:

- Asserts URL ref is **production allowlist**.
- Uses `pg_dump --schema-only` only (no `--data-only`, no auth users).
- Excludes `storage.objects` row data in managed dump.
- Excludes `supabase_migrations` from application dump (staging gets clean ledger).

**Abort if** `tradetraxs_live_project_ref` ≠ `fobudrkniacatvilbofw`.

---

## 6. Staging target safety checks (before restore)

```bash
export TRADETRAXS_STAGING_PROJECT_REF=vasclfbyzwlhngbiwiaq
export TRADETRAXS_ENV=staging
export LOADTEST_ENV=staging
# Branch connection string: Dashboard → Branches → staging → Connect → URI
export TRADETRAXS_STAGING_DATABASE_URL='postgresql://postgres.vasclfbyzwlhngbiwiaq:***@db.vasclfbyzwlhngbiwiaq.supabase.co:5432/postgres'

psql "$TRADETRAXS_STAGING_DATABASE_URL" -c '\conninfo'
# Must resolve to vasclfbyzwlhngbiwiaq — NEVER fobudrkniacatvilbofw
```

**Repository guard update (separate approved change):** `project-guard.sh` allowlist still defaults to `hxlcvffvyadlxcsqxxoy`. For this branch, set:

```bash
export TRADETRAXS_ALLOWED_STAGING_PROJECT_REF=vasclfbyzwlhngbiwiaq
```

before `restore-staging-schema.sh` / verify scripts. Do **not** change the production blocklist.

---

## 7. Safe execution sequence (approval required — do not run yet)

### Phase A — Diagnose branch failure (read-only)

1. Supabase Dashboard → Branches → `staging` → logs / migration status for **`MIGRATIONS_FAILED`** root cause (conflicting empty state, timeout, etc.).
2. Confirm branch remains **`vasclfbyzwlhngbiwiaq`** (do not delete until export path chosen).

### Phase B — Export production schema (read-only)

```bash
cd /path/to/trade-journal
unset TRADETRAXS_ENV LOADTEST_ENV   # export script requires non-staging env
export TRADETRAXS_PRODUCTION_DATABASE_URL='...'  # production, read-only session
./supabase/staging/scripts/export-production-schema.sh
```

**Outputs (gitignored):**

- `supabase/staging/artifacts/schema_application.sql` — `public`, `demo` DDL, functions, RPCs, RLS, indexes, triggers, views, publications (as present in dump)
- `supabase/staging/artifacts/schema_platform_custom.sql` — filtered auth/storage policies & hooks
- `supabase/staging/artifacts/BASELINE_SNAPSHOT.json` — metadata

**Includes:** extensions enabled on production at dump time (via pg_dump), GRANTS where dumped, Realtime publication membership if in schema.

**Excludes:** all row data; `storage.objects`; production `supabase_migrations` history.

### Phase C — Restore into staging branch

```bash
export TRADETRAXS_ALLOWED_STAGING_PROJECT_REF=vasclfbyzwlhngbiwiaq
export TRADETRAXS_ENV=staging
export TRADETRAXS_STAGING_DATABASE_URL='...'  # branch only
./supabase/staging/scripts/restore-staging-schema.sh
```

Then:

```bash
./supabase/staging/scripts/run-verify.sh baseline
```

### Phase D — Hardening (schema-only branch)

After restore (minimal row data), still run adapted hardening **before any app traffic**:

```bash
psql "$TRADETRAXS_STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f ./supabase/staging/scripts/full-clone/post-restore-hardening.sql
```

(Unschedules `pg_cron` if present; disables broker auto-sync flags — mostly no-op on empty tables.)

### Phase E — Forward-only SQL (not 512 replay)

1. Refresh `forward_migrations.manifest` from production ledger max vs repo (eng).
2. Apply:

```bash
./supabase/staging/scripts/apply-forward-migrations.sh
./supabase/staging/scripts/run-verify.sh all
```

3. Optionally `./supabase/staging/scripts/mark-baseline-migrations-applied.sh` (align CLI history **without** re-running SQL).

### Phase F — Non-sensitive reference data (optional, separate PO OK)

- `bootstrap/001_storage_buckets.sql` — **already run** by `restore-staging-schema.sh`.
- `bootstrap/002_staging_reference_seed.sql` via `seed-staging-reference.sh` only when `TRADETRAXS_STAGING_SEED_READY=yes` — **synthetic** monetization/platform rows, not prod copy.

### Phase G — Before connecting Vercel or apps

Complete [SIDE_EFFECT_GATES.md](../../supabase/staging/docs/SIDE_EFFECT_GATES.md):

- Auth Site URL → **staging host only**
- Stripe **test** keys; no prod webhooks
- Disable DB webhooks / edge hooks calling prod URLs
- No production broker tokens (empty tables help)
- Crons / `pg_net` / weekly report schedules reviewed

**Do not modify Vercel in WP-000A.**

---

## 8. Supabase CLI alternatives (if PO prefers CLI over shell scripts)

Equivalent **read-only** production export (operator machine, **not** executed here):

```bash
# Link must point at PRODUCTION only for dump; verify ref before running
supabase link --project-ref fobudrkniacatvilbofw
supabase db dump --db-url "$TRADETRAXS_PRODUCTION_DATABASE_URL" -f schema.sql --schema public,demo --data-only=false
```

Restore to branch:

```bash
psql "$TRADETRAXS_STAGING_DATABASE_URL" -v ON_ERROR_STOP=1 -f schema.sql
```

Prefer the **repo export script** — it already splits application vs platform hooks and runs guard checks.

**Avoid:** `supabase db push` / `migration up` on an empty database without baseline.

---

## 9. Can this branch be reused?

**Yes.** `vasclfbyzwlhngbiwiaq` is empty apart from platform schemas — safe to **restore in place**. Alternative is delete branch and recreate; **not required** unless Dashboard recommends reset after investigating `MIGRATIONS_FAILED`.

Do **not** merge branch into production.

---

## 10. Comparison: branching vs legacy `hxlcvffvyadlxcsqxxoy`

| | Supabase branch `staging` | Legacy staging project |
|--|------------------------|-------------------------|
| Ref | `vasclfbyzwlhngbiwiaq` | `hxlcvffvyadlxcsqxxoy` |
| In repo guards (default) | **No** — override env | **Yes** |
| Current state | Empty `public`, migrations failed | Unknown (not in MCP org list) |
| Recovery | pg_dump → branch URL | Same scripts + `TRADETRAXS_STAGING_DATABASE_URL` |

Pick **one** staging target for Vercel Preview; update [90-wp-000](./90-wp-000-staging-isolation-report.md) after PO choice.

---

## 11. What restoration will cover

| Object class | Via schema-only pg_dump + platform file + 001 bootstrap |
|--------------|---------------------------------------------------------|
| Tables / columns | Yes (`public`, `demo`) |
| Functions / RPCs | Yes |
| Indexes / constraints | Yes |
| Triggers | Yes |
| Views | Yes |
| RLS policies | Yes |
| Grants (as dumped) | Partial (`--no-privileges` on export — may need grant pass if RTV fails) |
| Extensions | Yes (if on prod at dump) |
| Storage buckets | `001_storage_buckets.sql` + policies from platform SQL |
| Realtime publications | Yes if in schema dump |
| Auth users / rows | **No** (by design) |
| Storage objects | **No** |

---

## 12. Stop condition

**No schema restore, no migration apply, no production writes, no Vercel changes** were performed in WP-000A.

**Wait for PO approval** on:

1. Staging target confirmation (`vasclfbyzwlhngbiwiaq`).
2. `TRADETRAXS_ALLOWED_STAGING_PROJECT_REF` guard update (optional code change).
3. Execution of Phases B–G by Ops/Eng with production read-only credentials in a secure shell only.

---

## 13. Related repo docs

- [MIGRATION_BASELINE.md](../../supabase/staging/docs/MIGRATION_BASELINE.md)
- [SIDE_EFFECT_GATES.md](../../supabase/staging/docs/SIDE_EFFECT_GATES.md)
- [export-production-schema.sh](../../supabase/staging/scripts/export-production-schema.sh)
- [restore-staging-schema.sh](../../supabase/staging/scripts/restore-staging-schema.sh)
- [90-wp-000-staging-isolation-report.md](./90-wp-000-staging-isolation-report.md)