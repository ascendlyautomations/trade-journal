# P2-002 Implementation Report — Analytics V3, Calendar V2, MF-001

**Status:** Implemented (staging-verified RPC layer + web loaders behind flags).  
**Staging only:** `vasclfbyzwlhngbiwiaq`. No production, iOS, RPC contract, or Vercel changes.

---

## 1. P2-001 closure results

| Check | Result |
|--------|--------|
| `008_p2_001_function_execute_hardening.sql` on staging | Applied (admin/demo/AI ingest EXECUTE revoked for `authenticated`) |
| `staging:p2-001-closure` admin RPC EXECUTE | **Pass** — empty `rpc_v1_admin%` grants for authenticated |
| Session RPC | **Pass** — `rpc_v1_session_bootstrap` (~2.7KB) |
| Root `.env.local` isolation | **Partial** — file exists but closure script reports `production_url: true` and missing recommended `staging_locked` / `TRADETRAXS_BLOCK_PRODUCTION_SUPABASE=1` bindings. Use [`.env.local.example`](../../.env.local.example) template before local P2-002. |
| Table privilege debt | **Documented** — 141 tables still use explicit authenticated DML via 007; RLS enforced; trades/profiles column-scoped. |
| Function privilege debt | **Documented** — blanket `EXECUTE ON ALL FUNCTIONS` remains except 008 carve-outs. |
| Session lifecycle / web build | Session path covered by P2-001 `staging:p2-001-verify`; **staging-connected `next build` not re-run in this session** (run locally after `.env.local` hardening). |

---

## 2–3. Architecture before / after

### Dashboard

| Before | After (flag ON, eligible filters) |
|--------|-----------------------------------|
| `useCachedTrades({ analyticsHistory: true })` → `useDashboardAnalytics` client math | `useCachedTrades` **without** `analyticsHistory` + `useDashboardAnalyticsSource` |
| Full analytics trade projection | `rpc_v1_analytics_dashboard_bootstrap_v3` + lazy `rpc_v1_analytics_dashboard_*_charts_v3` |
| Recent trades / compliance / RR target detail | Still from **recent trade window** (legacy hook fields preserved) |

**Eligibility (V3 authoritative):** all-account or single-account filters, standard presets, no copy-trading, no public-only, no account-type filter, no custom range / selected day. Otherwise **legacy only** (no concurrent V3 fetch).

### Calendar

| Before | After (flag ON, eligible filters) |
|--------|-----------------------------------|
| `analyticsHistory` + `buildCalendarDailyDataForMonth` (18:00 trading-day keys) | `rpc_v1_analytics_daily_range_bootstrap` month scope + ET **civil** `calendar_day` |
| Day list from client filter | `rpc_v1_analytics_calendar_day_trades` on day select |
| Copy-trading filters | **Legacy fallback** (RPC + iOS aggregator do not cover copy groups) |

---

## 4. RPCs reused

- `rpc_v1_analytics_dashboard_bootstrap_v3` — `()`
- `rpc_v1_analytics_dashboard_aggregate_charts_v3` — `()`
- `rpc_v1_analytics_dashboard_account_charts_v3` — `(p_account_id uuid)`
- `rpc_v1_analytics_daily_range_bootstrap` — `(p_start, p_end, p_account_id?, p_mode?)`
- `rpc_v1_analytics_calendar_day_trades` — `(p_calendar_day, p_account_id?, p_mode?)`
- `rpc_v1_analytics_revision` — `()` (verified; web revision polling not wired yet)

Native reference: `DashboardAnalyticsMapper.swift`, `AnalyticsCalendarBootstrapRepository.swift`, `CalendarAnalyticsAggregator.swift`.

---

## 5. Client-side calculations eliminated (when V3/V2 active)

- Dashboard KPI presets, equity curve, max drawdown, session/weekday/symbol distributions from **full analytics history** scan.
- Calendar month cell P&L / counts from **full history** aggregation.

**Retained client-side (bounded):** recent trades list, psychology/compliance warnings, targeted RR drill-down, copy-trading filters, custom date ranges, account-type filter, calendar year overview (still trade-cache), hour heatmap overlay (V3 hour chart mapping deferred — uses legacy hour data when trades window present).

---

## 6. MF-001 financial parity matrix

**Scope:** WP-000E primary Pro, all-accounts, `all` preset (fixture trades in 2025).

| Metric | Manifest | `staging:p2-002-verify` RPC | Web UI (flag ON) |
|--------|----------|----------------------------|------------------|
| Trade count | 87 | 87 | Mapper uses same preset metrics |
| Total P&L | 6769.73 | 6769.73 | Overlay from V3 bundle |
| MF1-01 P&L | 250.50 | *(per-trade — not in bootstrap)* | Trade detail unchanged |

**Not claimed:** native iOS runtime parity (no TestFlight compare this session). Win-rate denominator, PF edge cases, DST, copy dedupe — follow SQL/iOS definitions; web delegates to RPC when eligible.

---

## 7. Performance comparison (staging RPC probe, primary Pro)

| Path | Requests | Payload (bytes) | RPC ms |
|------|----------|-----------------|--------|
| Legacy dashboard (typical) | 1× analytics history + client CPU | Large (full analytics projection) | N/A (table scan) |
| V3 bootstrap + charts (measured separately in app) | 2 RPCs when eligible | **~13.8KB** bootstrap (verify script) | **~128ms** bootstrap, charts additional |
| Calendar month V2 | 1× daily_range | **~427B** Jan 2025 | **~82ms** |

Full app route timing not instrumented in CI; do not treat script bytes as end-user LCP.

---

## 8. Remaining `fullHistory` / `analyticsHistory` consumers

- Scorecard hydration (`useScorecardPageHydration`)
- Dashboard when V3 ineligible or flag OFF
- Calendar year view / `buildMobileWebCalendarYearOverview` when V2 ON
- Trades list, profile tabs, leaderboard, etc. (P2-003 scope)

---

## 9. Forward migrations 17–18

Staging already has `analytics_dashboard_metrics_multi_preset_bundles` (**`approval_required_before_apply: false`** in `staging:p2-002-verify`). No new migrations applied in P2-002.

---

## 10. Automated test / TypeScript / verification

| Command | Result |
|---------|--------|
| `npx tsc --noEmit` | Pass |
| `npm run test:analytics-phase1b` | **35** pass (incl. eligibility + cache invalidation) |
| `npm run staging:p2-002-verify` | **Pass** |
| `npm run staging:p2-001-closure` | **Fail** (root `.env.local` production URL present) |

---

## 11. Preview flag activation (local / preview only — not Vercel)

```bash
# .env.local (staging URL + optional guard — see .env.local.example)
NEXT_PUBLIC_BACKEND_V2_SESSION=1
NEXT_PUBLIC_BACKEND_V2_DASHBOARD_ANALYTICS_V3=1
NEXT_PUBLIC_BACKEND_V2_CALENDAR_ANALYTICS_V2=1
```

**Rollback:** set flags to `0` or remove; legacy paths activate automatically. No dual `analyticsHistory` when V3 eligible.

---

## 12. Blockers / P2-003 readiness

| Item | State |
|------|--------|
| Root `.env.local` production URL | Fix before claiming local isolation complete |
| Copy-trading dashboard/calendar | Legacy fallback documented |
| Analytics revision repair on focus | Not wired (optional) |
| Hour chart V3 mapping | Partial — legacy fallback |
| P2-003 Trades List V2 | Unblocked to start; analytics path independent |

---

## Key web modules

- `app/(app)/dashboard/useDashboardAnalyticsSource.ts`
- `lib/analytics/dashboardAnalyticsV3Mapper.ts`
- `lib/calendar/useCalendarV2MonthData.ts`
- `lib/backendV2/analytics*Repository.ts`, `analyticsCacheInvalidation.ts`
- `supabase/staging/scripts/p2-002-verify.mjs`

**Mutations:** `invalidateTradesCache` → `invalidateBackendV2AnalyticsCaches`.