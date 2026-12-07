# P3-001 — Runtime Functional Stabilization Report

**Status:** Complete (staging correction applied; local checkpoint saved)  
**Date:** 2026-12-06  
**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-phase3`  
**Branch / commit:** `phase3/visual-refinement` @ `7051550f` (+ P3-001 checkpoint commit follows)  
**Staging Supabase ref:** `vasclfbyzwlhngbiwiaq`

---

## 1. Executive summary

Root cause confirmed: **`service_role` lacked `public` table privileges** after schema restore and WP-000E / P2-001 authenticated-only re-grants. A **refined per-table** staging correction was applied with inventories and generated rollback. API routes, landing loaders, entitlements, and broker eligibility recovered. Dashboard chart sizing fixes applied. Runtime acceptance passes on **dev (`:3000`)** and **production-mode (`:3010`)** staging servers.

---

## 2. SQL correction (applied)

**Script:** `./supabase/staging/scripts/apply-p3-001-service-role-grants.sh`  
**Forward SQL:** `supabase/staging/corrections/p3-001/001_restore_service_role_table_privileges.sql`

| Step | Action |
|------|--------|
| Schema | `GRANT USAGE ON SCHEMA public, demo TO service_role` |
| `public` | Per-table `GRANT SELECT, INSERT, UPDATE, DELETE` for each `pg_tables` row (141 tables) — **no** `ON ALL TABLES`, **no** `ALTER DEFAULT PRIVILEGES` |
| `demo` | Per-table `GRANT ALL` (matches `20261003022528_demo_snapshot.sql`) |
| Sequences | Per-sequence `GRANT USAGE, SELECT` in `public` + `demo` |
| WP-000C | Re-assert `private.*_config` **SELECT-only** for `service_role` (no DML on integration wiring tables) |

**Production comparison:** `TRADETRAXS_PRODUCTION_DATABASE_URL` was **unset** in operator env; `export-production-schema.sh` uses `--no-privileges`, so parity is based on **hosted Supabase application contract** (service_role DML on `public` tables created via migrations) plus explicit WP-000C private restrictions—not blanket superuser grants.

**Inventories:**

| Artifact | `table_grants` rows |
|----------|---------------------|
| Before | 2 (`private` config SELECT only) |
| After | 699 (141×4 `public` DML + `demo` ALL + private SELECT) |

**Rollback:** `supabase/staging/artifacts/p3-001-service-role-rollback.sql` (5163 `REVOKE` statements; diff-generated from before/after JSON). Copied to `supabase/staging/corrections/p3-001/artifacts-service-role-rollback.sql`.

**Probe after apply:** `npm run staging:p3-001-probe` → exit **0**, `service_role_public_grant_count` **564**, no `42501` on probed tables.

---

## 3. Local environment isolation

| Setting | Value |
|---------|--------|
| `TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS` | **`disabled`** in repo root `.env.local` |
| Stripe / broker / OpenAI / LiveKit at runtime | Neutralized via `readStagingSafeIntegrationEnv()` when flag is `disabled` |
| Vercel preview parity | Aligned with doc **91** matrix |

Documented in `supabase/staging/.env.local.example` (comment to mirror flag in root `.env.local`).

---

## 4. API and loader verification

`npm run staging:p3-001-verify` (against `http://127.0.0.1:3000`):

| Check | Result |
|-------|--------|
| Service-role `posts` / featured public posts | **PASS** (data present) |
| Profile hydrate sample | **PASS** |
| Explore live broadcasts | **PASS** (0 rows = legitimate empty) |
| `GET /api/early-access/config` | **200** — `enabled: false`, `awardLimit: 0` |
| `GET /api/billing/entitlement` | **200** — Pro / trial / free / expired match fixtures |
| `GET /api/integrations/broker/import/eligibility` | **200**, `connectionCount: 0` (legitimate empty) |
| Landing HTTP | **200** |

**Early-access note:** `early_access_campaigns` has **no rows** on staging; `enabled: false` is **configuration-empty**, not a masked DB error (post-fix).

**Entitlements (fixtures):**

| Role | `traxProActive` | `source` |
|------|-----------------|----------|
| `primary_pro` | true | `manual` |
| `trial_trader` | true | `stripe` |
| `free_trader` | false | `none` |
| `expired_trader` | false | `none` |

---

## 5. Charts

| Component | Fix |
|-----------|-----|
| `DashboardSessionChart` V2 donut | Pixel `height` on `ResponsiveContainer` |
| `DashboardEquityCurve` V2 hero | `V2HeroEquityPlot` measures container → pixel height (no `height="100%"` on unmeasured shell) |

**Runtime acceptance:** No persistent `width(-1) height(-1)` warnings on dashboard passes (desktop + mobile, sidebar toggle on desktop).

---

## 6. Runtime acceptance

| Mode | Base URL | Result | Artifact |
|------|----------|--------|----------|
| Development | `http://127.0.0.1:3000` | **PASS** | `supabase/staging/artifacts/p3-001-runtime-acceptance-development.json` |
| Production build | `http://127.0.0.1:3010` | **PASS** | `supabase/staging/artifacts/p3-001-runtime-acceptance-production.json` |

**Gates:** service-role probe; API functional verify; Playwright dashboard + landing + trade anchors (**6,769.73** / **87** trades / **MF1-01 250.50** on production-mode); no unexpected API **5xx** (503 on `/api/billing/prices` excluded — expected staging integration disable); no repeated API fetch storms (`repeated_api_fetch: []`).

**Command:** `P3_001_BASE_URL=… P3_001_MODE=production npm run staging:p3-001-acceptance`

---

## 7. Security / build

| Suite | Result |
|-------|--------|
| `npm run test:wp000d-isolation` | **23/23 PASS** |
| `npm run test:batch3-c2-security` | **12/12 PASS** |
| `npm run build` | **PASS** |

RLS: authenticated `trades` SELECT verified for `primary_pro` fixture; no cross-user private trade leak in API verify script.

---

## 8. Why prior acceptance missed failures

Render-only browser checks; silent `[]` in featured/live loaders; early-access **200** mask; staging probes targeted **authenticated** RPC/grants, not **service_role** table ACLs.

---

## 9. Remaining limitations

| Item | Notes |
|------|--------|
| Production privilege diff | Re-run `apply-p3-001-service-role-grants.sh` when `TRADETRAXS_PRODUCTION_DATABASE_URL` is available to capture `p3-001-production-service-role-model.json` and diff against after-inventory |
| Early-access campaigns | Staging has zero campaign rows; enrollment UX remains off until fixture/seed adds rows |
| `fetchTradeReel` console noise | Occasional client-side `42501` log on trade detail before session attach (mobile); direct authenticated `trades` queries succeed — track separately from P3-001 DB fix |
| Dev-only dashboard anchors | Financial anchors asserted on **production-mode** server; dev `:3000` relies on API functional gates |

---

## 10. Operator commands

```bash
./supabase/staging/scripts/apply-p3-001-service-role-grants.sh   # already applied
npm run staging:p3-001-probe
npm run staging:p3-001-verify
HOSTNAME=127.0.0.1 PORT=3010 npm run start
P3_001_BASE_URL=http://127.0.0.1:3010 P3_001_MODE=production npm run staging:p3-001-acceptance
```

**Not pushed** per PO directive.