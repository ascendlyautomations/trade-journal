# Phase 2 — Performance baseline and bottleneck ranking

**Date:** 2025-12-04 (source ranking); **updated 2026-12-06 (I2-006 measurements)**  
**Authority:** [140-I2-006](./140-i2-006-performance-native-parity-report.md)

---

## Measurement status

| Measurement | Status | Notes |
|-------------|--------|-------|
| Browser cold/warm route (1440×900, prod `next start`) | **Partial R** | Playwright harness `staging:i2-006-browser` — heading-ready ms only |
| Vercel SSO HAR | **Blocked / U** | [93](./93-runtime-verification-authorization-matrix.md) |
| Staging RPC payload/latency sweep | **R** | `staging:i2-006-performance` — n=5 medians on wp000e `primary_pro` |
| Legacy vs V2 RPC bytes | **R** | Owner rows **~144 KB** vs dashboard V3 path **~16.5 KB** (two-call modeled startup) |
| `next build` | **R** | I2-006 pass on integration branch |
| Duplicate request counting in browser | **U** | Observer not yet attributing Supabase in headless run |
| iOS Instruments | **U** | Not in scope |

---

## Verified RPC medians (2026-12-06, staging)

| RPC | Median ms | ~Bytes | Notes |
|-----|-----------|--------|-------|
| `session_bootstrap` | 77 | 2.7k | |
| `analytics_dashboard_bootstrap_v3` | 88 | 13.8k | Matches **6769.73** net |
| `trades_list_bootstrap_v2` p1 | 104 | 33.1k | vs owner rows **144k** |
| `calendar_bootstrap` Oct 2025 | 63 | **106k** | **Primary remaining RPC payload hotspot** |
| `analytics_daily_range_bootstrap` | 48 | 0.4k | Preferred bounded calendar path |
| `messaging_bootstrap` v2 | 52 | 3.2k | |
| `feed_bootstrap` v1 | 214 | 1.2k | Rank v2 not measured (migration gated) |

---

## Browser heading-ready medians (prod local → staging API)

| Route | Cold p50 ms | Warm p50 ms |
|-------|-------------|-------------|
| Dashboard | 105 | 93 |
| Trades | 136 | 101 |
| Calendar | 112 | 91 |
| Feed | 129 | 92 |
| Messages | 102 | 74 |

**Proposed target:** warm p50 **< 250** ms on fixture account (PO approval pending).

---

## Source-verified web hot paths (ranked)

| Rank | Path | Cause | Phase 2 lever |
|------|------|-------|---------------|
| 1 | `/trades` + analyst `fullHistory: true` | Large trade SELECT into memory | `trades_list_bootstrap_v2` paged (**R:** p1 33k vs 144k) |
| 2 | `/dashboard` with flags OFF | `analyticsHistory` + chart client compute | Analytics V3 bootstrap + flag ladder |
| 3 | `/calendar` | Trade cache / large `calendar_bootstrap` | `analytics_daily_range_bootstrap` (**R:** 428 B) |
| 4 | Login → shell | Profile + trades prefetch overlap | `session` bootstrap single-flight |
| 5 | `/feed` | v1 bootstrap latency | v2 rank when migration + flag ON |
| 6 | `/messages` | v2 bootstrap OK | `messageThreads` when ON |
| 7 | Profile owner | statistics RPC + REST tabs | Unified profile bootstrap |
| 8 | Media / stories | Signed URL fan-out | Batch + existing RPCs |

---

## Baseline capture plan (remaining)

1. PO SSO browser HAR with flag ladder ON vs OFF.  
2. Instrument Supabase requests in `i2-006-browser-routes.mjs` (CDP).  
3. Realtime subscription counts per route mount.  
4. Optional iOS Instruments on TestFlight staging.

---

## Bottleneck ranking summary

**Primary:** Client-side journal aggregation when Backend V2 analytics flags OFF (MF-001/002).  
**Secondary:** `calendar_bootstrap` payload size even on RPC path.  
**Tertiary:** Feed v1 latency; thread double-fetch when `messageThreads` OFF.