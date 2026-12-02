# MF-001 — Analytics Clarification (Read-Only)

**Date:** 2025-12-01 · **Post:** BUILD-01  
**Authority:** PO request to separate incorrect values from path/parity gaps

## Executive classification

| Class | Meaning | MF-001 today |
|-------|---------|--------------|
| **A** | Incorrect trading analytics or financial values | **Likely** for dashboard KPIs, calendar day totals, equity curve, streaks when compared to iOS V3 SQL — **not numerically proven** in this doc |
| **B** | Missing native/web functional parity | **Yes** — web does not call `rpc_v1_analytics_*` in `app/` |
| **C** | Correct analytics via inefficient client path | **Partial** — same formulas on full trade history may match for simple scopes; **insufficient** for release parity claims |
| **D** | Unverified — requires runtime comparison | **Yes** — RTV-05/06 never executed on current branch |

**Severity:** **P0** for release marketing parity; **Pass 3** for remediation (WP-030–032).  
**Not a BUILD-01 item** — no analytics code changed.

---

## Affected analytics surfaces

### Dashboard (`/dashboard`)

| Block | Web path | Native path | Class |
|-------|----------|-------------|-------|
| KPI presets (P&amp;L, win rate, PF, avg W/L, counts) | `useCachedTrades({ analyticsHistory: true })` → `useDashboardAnalytics` | `rpc_v1_analytics_dashboard_bootstrap_v3` | **B** / **D** |
| Equity curve | Client chronological sort + running sum | Server equity block + `analytics_realized_sort_ts` | **B**, **A-risk** (sort/day) |
| Session / hour / weekday charts | `dashboardChartBuckets.ts`, client keys | Server session/day RPCs | **B** |
| Streaks | `calculateStreaks` on client | Native streak rules (MF-029 breakeven gap) | **A** / **B** |
| Max drawdown | Client on filtered trades | Server distributions | **B** |
| Payout hero slice | `readDashboardBootstrapCache` / profile fallback | Part of native bootstrap | **C** partial |

**Evidence:** `app/(app)/dashboard/page.tsx`, `useDashboardAnalytics.ts`, `DashboardCharts.tsx` (presentation only).

### Calendar (`/calendar`)

| Block | Web path | Native path | Class |
|-------|----------|-------------|-------|
| Month grid cells | `calendarTradeAggregation.ts` on trade cache | `rpc_v1_analytics_daily_range_bootstrap` | **B**, **A-risk** (trading day key) |
| Period summaries | `computePeriodTradeStats` | Range bootstrap summary | **B** |
| Day drill-down list | Client filter by day | `rpc_v1_analytics_calendar_day_trades` | **B** |

### Trades list (downstream)

| Item | Class |
|------|-------|
| `fullHistory: true` feeds client analytics | **B** (MF-002) — load model, not wrong math per se |

---

## Shared contracts (exist; web not wired for charts)

- `rpc_v1_analytics_dashboard_bootstrap_v3`  
- `rpc_v1_analytics_*` chart RPCs  
- `rpc_v1_analytics_daily_range_bootstrap`  
- `rpc_v1_analytics_revision`  

**Flags:** `dashboardAnalyticsV3`, `calendarAnalyticsV2` — **iOS** in `03-flag-readiness`; **no web env keys** in `lib/backendV2/flags.ts` (MF-020).

---

## User impact

- Traders may see **different** dashboard/calendar numbers vs iOS for same account/filters (especially multi-account, copy-trade, trading-day boundaries, streaks).  
- **Not observed** as user-reported production incident in audit — **risk** before unified marketing.

---

## Recommended resolution

| Pass | Work |
|------|------|
| **Pass 3** | WP-030 loader → WP-031/032 cutover staging only |
| **Before prod flags** | RTV-05/06 numeric fixtures |
| **Pass 2** | None for MF-001 (do not treat as cosmetic) |

---

## Incorrect financial values?

**Cannot assert live incorrectness without RTV.** Source analysis says **semantic drift is plausible (A)** especially calendar trading-day bucketing and streak rules; **dominant gap is B** (wrong data plane). **Do not** classify MF-001 as “performance only.”