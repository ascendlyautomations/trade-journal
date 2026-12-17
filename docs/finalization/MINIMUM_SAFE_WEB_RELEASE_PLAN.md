# Minimum Safe Web Release Plan

**Integrated candidate:** `release/finalization-rc1` @ `aa21e14996da4a99ac7c222bcd57fb9c00ce75ce`  
**Production backend baseline:** Release A on `fobudrkniacatvilbofw` (verified read-only 2026-12-16)

---

## Recommendation: **Option A** (minimize risk)

Deploy the **modernized website** against the **existing Release A production database**, with **Release B features disabled** (private media, private typing, B1/B2-dependent UI).

**Option B** (complete Release B on production before any web deploy) is **not required** to ship the majority of web modernization and **delays** value with **higher** coordinated blast radius (schema + iOS media dual-stack).

Use **Option B** only as a **parallel track** for secure DM/room private media—not as a gate for the whole site.

---

## Option A — Release A backend only

### What ships

- Modern web UI/UX, routing, performance, and flag-gated Backend V2 loaders.
- Default-on: `feed`, `messages` (unchanged from today’s web contract).
- Incrementally enable after staging RTV: `session`, `dashboard`, `dashboardAnalyticsV3`, `calendarAnalyticsV2`, `tradesList`, `messageThreads`, `rooms`, `activity`, `explore`, `leaderboard`, `propFirm`.

### Required migrations

| Environment | Action |
|-------------|--------|
| **Production** | **None new** — Release A already applied |
| **Staging** | No re-apply of B1/B2/P4-11; finish P4-17 manual when testing typing |

### Required feature flags (production)

| Flag / env | Setting |
|------------|---------|
| `NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA` | **0** / unset |
| `TRADETRAXS_PRIVATE_DM_MEDIA` | **0** |
| `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME` | **0** |
| `NEXT_PUBLIC_BACKEND_V2_*` analytics/journal | **OFF** at cutover; enable per ladder after staging RTV |
| `NEXT_PUBLIC_BACKEND_V2_FEED` / `MESSAGES` | **ON** (defaults) |

### Unsupported on Option A (acceptable)

- Web private DM/room media upload + sign-only paths (needs B1).
- Web private typing channels (needs P4-17 RLS + helpers on prod).
- B2 historical media backfill tooling.

### iOS 1.1 compatibility

**PASS** — continues public `screenshots` / `message-audio`; RPC EXECUTE confirmed on prod for shipped surfaces.

### Staging validation before prod web

1. `npm run test:release-a-regression` (with staging URL + env).
2. Incremental Backend V2 flag ladder on preview (`phase3-backend-v2-flags.env.example` — one group at a time).
3. Physical iOS smoke against staging (dashboard V3, DM, rooms, broker, billing).
4. PAR-002 / analytics completeness spot check on large accounts.

### Deployment order

1. **Git:** fast-forward `main` to integrated RC SHA (no production deploy).
2. **Vercel:** build from unified SHA; production env **unchanged** Release B flags.
3. **Ops:** monitor RPC errors and entitlement endpoint.
4. **Flags:** enable journal/analytics flags only after staging sign-off (documented ladder).

### Rollback

| Layer | Action |
|-------|--------|
| Vercel | Redeploy previous production deployment |
| Flags | Set `NEXT_PUBLIC_BACKEND_V2_*` to `0` for newly enabled flags |
| Database | **No rollback** (no new migrations in Option A) |
| Git | `git reset --hard` to `RC1-UNIFIED-AUDIT-DOCS` or `PROD-MAIN-REFERENCE` on integration branch only |

---

## Option B — Release B before web

### Additional production migrations (manifest order)

1. `20261216130000` – `20261216150000` (B1)  
2. `20261217120002` (P4-17 helpers)  
3. Manual P4-17 Realtime RLS (owner SQL)  
4. `20261217130000` (B2)

### Additional flags

- Private media and typing per [FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md](../security/FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md).

### iOS requirement

**CONDITIONAL / likely BLOCKER** for full private media — TestFlight with dual-stack per [PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md](../security/PHASE4B_IOS_PRIVATE_MEDIA_HANDOFF.md); **do not** force B3 on prod without min version.

### When to choose Option B

- Product mandates secure private DM media on **day one** of web modernization on production.
- Otherwise **defer** Option B after Option A web is stable.

---

## Customer-facing work remaining (both options)

| Area | Status |
|------|--------|
| Staging RTV for modernized surfaces | **Required** |
| Production ops matrix alignment (`BL-P1-10`) | **RTV** |
| PAR-003 / PAR-004 product decisions (calendar, null PnL) | **Not blocking** Option A with flags OFF |
| UX/marketing polish | Product backlog |
| Release B + iOS dual-stack | **Parallel track** |

---

## Gate

**Production web deploy** requires explicit approval beyond this document. Source integration and Option A **readiness** are satisfied at `aa21e149`; **runtime** proof remains staging + operator sign-off.