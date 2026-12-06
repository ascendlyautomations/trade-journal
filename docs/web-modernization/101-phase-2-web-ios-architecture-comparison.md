# Phase 2 — Web vs native iOS architecture comparison

**Date:** 2025-12-04  
**Evidence:** Source review of `lib/backendV2/*`, `app/*`, `native-ios/TradeTraxs/**`; staging RPC smoke (subset)

Legend: **S** source-verified · **R** runtime-verified (staging JWT) · **H** historical audit · **U** unverified runtime

---

## Cross-cutting pattern matrix

| Concern | Native iOS (Release) | Web (default prod build) | Phase 2 direction |
|---------|----------------------|---------------------------|-------------------|
| Feature flags | `productionShippedFlags` — session, dashboard, feed+rank, profile, messages+threads, rooms, activity, explore, leaderboard, calendar, tradesList, dashboardAnalyticsV3, calendarAnalyticsV2, propFirm, profileTradesSummaryV2, viewerSyncState, … (**S**) | Only `feed`, `messages` ON; explicit env for others (**S** `flags.ts`) | Staged flag ladder on **preview only**; no prod big-bang |
| Contract registry | `BackendV2Versioning.RPCName` includes v2 feed/messaging (**S**) | `BackendV2RpcNames` in `versioning.ts` — **no** `rpc_v2_*` keys (**S**) | Add web adapters for v2 where iOS already ships rank/messaging v2 |
| Bootstrap transport | `SupabaseRPCClient` + repositories under `Data/BackendV2/` (**S**) | Same pattern under `lib/backendV2/` (**S**) | Wire pages to repositories when flags ON |
| Single-flight / dedupe | Per-repository actors (**S**) | `*SingleFlight.ts`, `ensureSupabaseSessionRpcSingleFlight` (**S**) | Extend to analytics loader; audit duplicate session calls (**H** SM-010) |
| Session hydration | `SessionBootstrapRepository` → GRDB + badge fields (**S**) | `sessionBootstrapCache` + partial `UserProfileProvider` (**S**) | Single writer; deprecate parallel profile SELECT when session ON |
| Entitlements | Profile slice in session bootstrap + native entitlement service (**S**) | `UserProfileProvider` + `isProActive` on profile row (**S**) | Session bootstrap should own badges/slots; avoid duplicate fetches |
| Analytics | V3 bootstrap + optional GRDB cache flags (**S**) | Dashboard charts from `useCachedTrades` / client rollups (**S**) | **Significant** — new `lib/analytics` loader consuming V3 RPC |
| Calendar | `calendarAnalyticsV2` + `rpc_v1_calendar_bootstrap` with params (**S**) | Trade calendar from cached trades (**S**) | Adopt calendar bootstrap + daily range RPC |
| Trades list | `tradesList` + `tradeJournalSummaryV2` flags (**S**) | `fullHistory` / REST owner rows when flags OFF (**S**) | Enable `tradesList`; resolve overload / use v2 signature |
| Trade detail | `tradeDetail` + `trade_summary_json` / detail bootstrap (**S**) | Mixed owner read RPCs + REST (**S**) | Align with Trade Summary V2 contract |
| Feed | `feed` + `feedRotatingRank` → `rpc_v2_feed_bootstrap` (**S**) | `feed` ON; `feedRotatingRank` OFF → v1 bootstrap (**S**) | Staging: enable rotating rank after cursor persistence (**H** IMP-15J) |
| Stories | Story RPCs + GRDB cache (**S**) | Web story RPCs in `lib/activeStories.ts` (**S**) | No new channels; fix catalog/DM deep links (**H**) |
| Messages | `messages` + `messageThreads` ON (**S**) | `messages` ON; threads flag OFF — legacy thread load (**S**) | Enable `messageThreads` on staging first |
| Activity | `activity` bootstrap ON (**S**) | Activity route **presentation** without bootstrap repository (**H** IMP-17A-001) | Wire `rpc_v1_activity_bootstrap` |
| Rooms | `rooms` + `roomPresence` (**S**) | `rooms` OFF — community page legacy (**S**) | Staging rooms bootstrap |
| Prop firm | `propFirm` ON + fallback compat (**S**) | Repository exists; flag OFF default; hydration fallback (**S**) | Staging ON with parity tests |
| Realtime | Selective GRDB + `analyticsRealtime` flag (**S**) | Broad `postgres_changes` in providers (**H** Audit 06) | Consolidate channels; mutation matrix SM-* |
| Media | URL cache + native image pipeline (**S**) | `optimizedStorageImage`, story signed URL RPCs (**S**) | Reuse storage contracts; no prod bucket copy |
| BFF / API | Same Supabase + occasional API for LiveKit/AI (**S**) | `app/api/*` for Stripe, AI, cron (**S**) | **Protected** — no contract changes without iOS review |

---

## Per-feature notes (native reference → web gap)

### Session & shell

- **iOS:** Cold start → `rpc_v1_session_bootstrap` when flag ON; badges drive tab UI (**S**).  
- **Web:** Navbar/tab bar optionally reads `sessionBootstrapCache`; profile provider still loads profile independently when session OFF (**S**).  
- **Gap:** Duplicate network on login path; PO report of “no Supabase requests” was **staging grants** (fixed WP-000E), not missing client (**R** wp000e-verify).

### Dashboard

- **iOS:** Dashboard bootstrap + Analytics V3 charts repository (**S**).  
- **Web:** `readDashboardBootstrapCache` partial; charts still tied to trade cache (**S**).  
- **R:** `rpc_v1_dashboard_bootstrap` returns ~115KB on fixture user — payload size risk (**R**).

### Journal (trades / calendar / scorecard)

- **iOS:** `trades_list_bootstrap_v2`, calendar bootstrap with account/window params, trading rules via analytics revision (**S**).  
- **Web:** Client filters on `useCachedTrades`; scorecard derives from same cache (**S**).  
- **Staging:** Calendar RPC requires `p_year`, `p_month`, … (**DB**); trades list overload ambiguous (**R**).

### Social (feed / profile / explore)

- **iOS:** Feed v2 rank path; profile tab RPCs; explore bootstrap (**S**).  
- **Web:** Feed v1 wired when `feed` ON; profile page hybrid REST + optional `profile` flag; explore partial (**S**).

### Messaging & activity

- **iOS:** `rpc_v2_messaging_bootstrap` / v1 catch-up; thread bootstrap (**S**).  
- **Web:** Inbox uses messaging bootstrap when ON; thread page legacy path when `messageThreads` OFF (**S**).

### Financial (payouts / expenses / prop firm)

- **iOS:** Prop firm bootstrap ON (**S**).  
- **Web:** Prop firm V2 with legacy fallback; payouts/expenses Phase 1 presentation preserved (**S** IMP-18A/B).  
- **Parity:** Aggregation logic shared in TS; MF-001 still needs cross-client RTV ([106](./106-phase-2-financial-parity.md)).

### AI Analyst

- **iOS:** Coach RPCs + persistence migrations in repo forward set (**98**).  
- **Web:** BFF `app/api/ai/*` + `ai_coach_conversations` reads (**S**).  
- **Gap:** Forward migrations 9–10 in doc 98 may be required on staging before full parity (**U** until apply approved).

---

## Patterns inappropriate to copy verbatim to web

| Native pattern | Why not 1:1 on web |
|----------------|-------------------|
| GRDB local cache flags (`*AnalyticsGRDB`) | Web uses memory/sessionStorage + React cache — use **equivalent lifetime**, not SQLite |
| UIKit/SwiftUI lifecycle refresh | Use Next.js route focus + `visibilitychange` + existing prefetch hooks |
| Background fetch tasks | Service worker not in scope; use stale-while-revalidate on navigations |
| UserDefaults flag overrides | Keep `localStorage` + `NEXT_PUBLIC_*` static embed rule (**S** flags.ts comment) |

---

## Native defects / inconsistencies (evidence-based, not exhaustive)

| Item | Note |
|------|------|
| Feed rank fallback | iOS documents v2 fallback to v1 on RPC failure (**S** comments) — web should mirror explicit fallback, not silent mixed state |
| Profile pin persistence | Web column pins vs iOS RPC pins (**H** IMP-14E-01) — Phase 2 unified persistence decision |
| Fixed 7s story timer | Web/iOS duration contract mismatch (**H** IMP-15G-05) — product call, not backend |

---

## Verification gaps for Phase 2 implementation

1. Authenticated browser HAR at 1440×900 and 390×844 (**U** — Vercel SSO blocks agent).  
2. iOS vs web numeric dashboard/calendar compare on WP-000E fixtures (**U**).  
3. Side-by-side flag matrix on staging preview with env overrides (**U** PO).