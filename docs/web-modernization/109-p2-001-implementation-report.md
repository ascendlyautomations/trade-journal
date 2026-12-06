# P2-001 — Implementation report (staging contracts + session foundation)

**Date:** 2025-12-04  
**Status:** Complete — staging verified; production / Vercel untouched  
**Staging ref:** `vasclfbyzwlhngbiwiaq`

---

## 1. Staging tooling restored

| Item | Result |
|------|--------|
| `supabase/staging/.env.local` | Present — loads via `load-staging-env.mjs` |
| Project guard default allowlist | Updated to `vasclfbyzwlhngbiwiaq` (`project-guard.sh`) |
| Scripts | `npm run staging:p2-001-harden`, `staging:p2-001-verify`, `staging:wp000e-verify` |

---

## 2. Permission changes (exact)

**Applied:** `supabase/staging/bootstrap/007_p2_001_staging_api_hardening.sql`  
**Rollback snapshots:** `supabase/staging/artifacts/p2-001-privileges-before.json`, `p2-001-privileges-after.json`

| Change | Detail |
|--------|--------|
| `public.trades` | **Revoked table-level SELECT** from `authenticated`/`anon`; restored **column-safe SELECT** per `20260930163000`; kept **INSERT/UPDATE/DELETE** for owner DML + RPC definer reads |
| `public.profiles` | Unchanged column grant pattern from 006 |
| Other `public` tables | `REVOKE ALL` then `GRANT SELECT, INSERT, UPDATE, DELETE` (RLS unchanged — all tables had RLS enabled) |
| Functions | `GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated` |

**Measured (`information_schema`):** `trades` table-level `SELECT` removed for `authenticated`; column `SELECT` remains on safe projection only.

**Runtime-verified:** WP-000E primary trade count **87** via `select("id")`; journal `notes` column not returned on direct select; free user cannot read primary private trades.

---

## 3. Session architecture

### Before

- Flag `backendV2.session` default **OFF** on web.
- `UserProfileProvider` → `fetchSettingsProfileRow` (REST `profiles` + private fields merge) on login.
- Parallel legacy warmers: notification prefs + trading account settings (`dataPrefetch` deferred bucket).
- Badges: mix of REST + optional session cache when flag manually ON.

### After

- **Local staging-connected dev:** `NEXT_PUBLIC_BACKEND_V2_SESSION=1` in root `.env.local` (gitignored) — **not** committed; preview doc updated.
- Flag ON → **single** `loadSessionBootstrapForUser` → `rpc_v1_session_bootstrap` (single-flight + user-scoped cache).
- Profile slice via `userProfileSliceFromSessionBootstrap` (maps `session_profile` + `viewer.display_name`).
- Legacy REST path preserved when flag **OFF** (no dual writers when OFF).
- `refreshProfile` / post-Stripe reconcile re-bootstrap session when flag ON.
- `dataPrefetch`: skips deferred prefs/account warmers when **session ON** (prefs + accounts_summary in RPC).
- Realtime `profiles` UPDATE still patches `sessionBootstrapCache` via `patchSessionProfileSlice`.

### RPC reused (unchanged contract)

- `rpc_v1_session_bootstrap` — `()` — decode `SessionBootstrapV1` (`lib/backendV2/contracts.ts`)

---

## 4. Redundant requests eliminated (session flag ON)

| Path | Before (est.) | After (runtime staging) |
|------|-----------------|-------------------------|
| Login hydrate | 1× `profiles` (+ merge) + badge REST helpers in legacy REST repo | **1×** session RPC |
| Deferred prefetch | `notification_preferences` + `tradingAccountsSettings` | **Skipped** when session ON |
| `refreshProfile` | REST profile | **1×** session RPC (forced) |

**Staging RPC smoke (primary_pro, 2025-12-04):** ~**99–113 ms**, payload ~**2.1–2.7 KB** per account (`staging:p2-001-verify`).  
**Legacy REST session repo** (source): ~**8** parallel table reads when dual-run/dev comparison enabled — not re-benchmarked in browser HAR.

---

## 5. State ownership

| Domain | Owner when session ON |
|--------|------------------------|
| Shell profile + entitlements | `sessionBootstrapCache` + `UserProfileProvider` state derived from RPC |
| Badges (DM / notifications) | `sessionBootstrapCache` (`getSessionBadges`, `patchSessionBadges`) |
| Accounts summary (shell) | Session RPC `accounts_summary` |
| Following IDs (feed) | Session cache (`getSessionFollowingIds`) |
| User-scoped isolation | `loadGeneration` + cache keyed by `userId`; `clearSessionBootstrapCache` on sign-out |

---

## 6. Tests and verification

| Check | Result |
|-------|--------|
| `staging:p2-001-verify` | **Pass** — 8 WP-000E accounts, RPC mapping, cross-user block, trades column boundary |
| `staging:wp000e-verify` | **Pass** after `select("id")` count fix for column grants |
| `userProfileFromSessionBootstrap.test.ts` | **Pass** |
| `sessionBootstrap.phase26.test.ts` | **Pass** (single-flight) |
| `npx tsc --noEmit` | **Pass** |
| Browser HAR | **Not run** (Vercel SSO) |

---

## 7. Preview-only activation (not applied to Vercel)

Add to **preview** `web-modernization` branch env only:

```bash
NEXT_PUBLIC_BACKEND_V2_SESSION=1
```

Documented in `supabase/staging/preview/web-modernization-vercel-env.example`.  
Production: leave unset (default OFF). No other Backend V2 flags enabled.

---

## 8. Remaining blockers

| Blocker | Package |
|---------|---------|
| Dashboard/calendar still client-derived | P2-002 |
| Trades list `fullHistory` | P2-003 |
| Browser SSO performance HAR | P2-011 / PO manual |
| `profile_owner_private_fields` still needed for REST fallback paths | Until full session cutover on prod |

---

## 9. Readiness for P2-002

- Staging grants + session RPC **stable** for fixture users.
- Session flag pattern validated locally; preview env template ready.
- **MF-001** still requires Analytics V3 loader — **no change** in P2-001.

---

## Findings register

| ID | Update |
|----|--------|
| P2-STG-003 | **Mitigated on staging** — 007 applied; snapshots on disk |
| P2-OWN-001 | **Partially closed** — session single-writer when flag ON |
| MF-007 / ST-015 | Improved for shell; billing reconcile still uses REST poll (Stripe path) |