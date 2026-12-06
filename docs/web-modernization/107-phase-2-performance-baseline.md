# Phase 2 — Performance baseline and bottleneck ranking

**Date:** 2025-12-04  
**Method:** Source analysis + historical staging RPC timing; **no** authenticated browser HAR this pass

---

## Measurement status

| Measurement | Status | Notes |
|-------------|--------|-------|
| Browser cold/warm route HAR (1440×900, 390×844) | **Blocked / U** | Vercel deployment protection → SSO ([93](./93-runtime-verification-authorization-matrix.md)) |
| Staging RPC payload/latency sweep | **Partial R** | Prior session: session/dashboard/feed/messaging/activity/analytics V3/prop firm/insights OK; local env missing in re-run |
| `next build` / bundle stats | **Historical S** | [04-performance](./04-performance.md), BUILD-01 — not re-run |
| Duplicate request counting in app | **S** | `fullHistory` on trades + analyst routes ([`appDataCache.analyticsHistory.test.ts`](../../lib/appDataCache.analyticsHistory.test.ts)) |
| iOS Instruments | **U** | Not in scope |

---

## Source-verified web hot paths (ranked)

| Rank | Path | Cause | Phase 2 lever |
|------|------|-------|---------------|
| 1 | `/trades` + analyst `fullHistory: true` | Loads large trade SELECT into memory | `trades_list_bootstrap_v2` paged |
| 2 | `/dashboard` with flags OFF | `analyticsHistory` + chart client compute | Analytics V3 bootstrap |
| 3 | `/calendar` | Same trade cache scan | `analytics_daily_range_bootstrap` |
| 4 | Login → shell | Profile + trades prefetch overlap | `session` bootstrap single-flight |
| 5 | `/feed` | v1 bootstrap + impression batching | v2 rank only when flag ON |
| 6 | `/messages` | v2 bootstrap (OK) + thread legacy when threads OFF | `messageThreads` |
| 7 | Profile owner | statistics RPC + REST tabs | Unified profile bootstrap |
| 8 | Media / stories | Signed URL fan-out | Batch + existing RPCs |

---

## RPC payload observations

| RPC | Observation | Evidence class |
|-----|-------------|----------------|
| `rpc_v1_dashboard_bootstrap` | Large JSON (trade window + meta) — **~100KB+ class** on fixture user | **R** historical smoke (order of magnitude) |
| `rpc_v1_analytics_dashboard_bootstrap_v3` | Comparable or larger than dashboard bootstrap | **R** partial |
| `rpc_v1_session_bootstrap` | Smaller shell payload | **R** |
| `rpc_v1_feed_bootstrap` | Depends on follow graph; WP-000E social seeded | **U** size |
| Client `fullHistory` trade SELECT | **Dominates** when flags OFF — unbounded growth with account age | **S** MF-002 |

**Do not cite exact millisecond timings** without fresh instrumentation — record in Phase 2 implementation RTV.

---

## Request waterfall (default prod web, **S**)

Typical authenticated dashboard load (flags OFF):

1. Supabase session restore  
2. `profiles` row (UserProfileProvider)  
3. `ensureTradesLoaded` analytics history  
4. Optional psychology RPC  
5. Multiple chart `useMemo` passes on full array  

**Target state (flags ON):** session bootstrap → analytics V3 (+ lazy chart RPCs) → **no full trade download** for dashboard.

---

## Cache effectiveness (**S**)

| Cache | TTL | Issue |
|-------|-----|-------|
| `appDataCache` | 5m default | Serves many routes — stale analytics after mutation |
| `sessionBootstrapCache` | session | Unused when flag OFF |
| Feed bootstrap | cursor-based | Good |

---

## Realtime cost (**H**)

Broad `postgres_changes` on trades — count subscriptions per layout in implementation RTV (P2-007).

---

## Baseline capture plan (before/after Phase 2)

1. PO SSO browser session on staging preview — record HAR for: login, dashboard, trades, calendar, feed, messages.  
2. Node script: RPC timing + `JSON.stringify` byte length for WP-000E primary (credentials local only).  
3. Compare flag ladder OFF vs staging ladder ON.  
4. Document duplicate request counts via Network panel filter `rest/v1` + `rpc`.

---

## Bottleneck ranking summary

**Primary:** Client-side journal aggregation (MF-001 + MF-002).  
**Secondary:** Duplicate session/profile fetches.  
**Tertiary:** Feed v1 without rank session; thread double-fetch.