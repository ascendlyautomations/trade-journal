# P2-004 Implementation Report — Journal Architecture Completion

**Status:** Implemented behind existing Backend V2 flags (defaults OFF). Staging verified.  
**Environment:** Active staging `vasclfbyzwlhngbiwiaq`; production blocked; backup preserved.

---

## 1. Consumers migrated (flags ON)

| Surface | Before | After |
|---------|--------|--------|
| Dashboard KPIs (custom, copy, account type, presets) | `analyticsHistory` + client math | V3 bootstrap + `rpc_v1_analytics_daily_range_bootstrap` scope compose |
| Calendar year + copy filters | `analyticsHistory` + trade scan | Year `daily_range` + civil month rollup |
| Trades list (copy, drilldown, picture, hold, selected date) | `fullHistory` | V2 `fetch_all` paginated RPC pages + client pipeline |
| Scorecard scope | `analyticsHistory` | V3 analytics source + scoped V2 `fetch_all` |
| AI Analyst catalog | `fullHistory` | V2 `fetch_all` catalog |
| Withdrawals / live ledger balance | `fullHistory` per account | V3 account `all` preset net P&L + ledger RPCs |
| Dashboard refresh | Always `analyticsHistory` | Skips when V3 owns scope |

---

## 2. RPCs reused

- `rpc_v1_analytics_dashboard_bootstrap_v3`
- `rpc_v1_analytics_dashboard_*_charts_v3` (unchanged preset paths)
- `rpc_v1_analytics_daily_range_bootstrap` — custom, account-mode, copy client filter, calendar year
- `rpc_v1_analytics_calendar_day_trades` — day drilldown (existing)
- `rpc_v1_trades_list_bootstrap_v2` — list + analyst + scorecard scope

---

## 3. Full-history eliminated (ordinary navigation)

Automatic `fullHistory` / `analyticsHistory` removed for above paths when flags eligible. Replaced with bounded RPC pages or aggregate daily rows.

---

## 4. Remaining justified full-history consumers

| Call site | Trigger | Why |
|-----------|---------|-----|
| `/trades` | Flags OFF or demo | Legacy fallback |
| Dashboard | `showPublicOnly` | Public filter needs trade-level fields not in V3 overlay |
| Psychology analytics | Default `useCachedTrades()` recent window | Scope may need bounded V2 follow-up (P2-005) |
| Export / profile bulk | User-driven export | Complete dataset legitimate |
| Trade detail comparison UI | Deferred | `rpc_v1_trade_detail_owner_comparison` not wired (native parity) |

---

## 5. Missing backend capabilities (approval required)

- **Trade detail owner comparison** — native contract exists; web stub only (`JournalTradeDetailComparison.tsx`).
- **Dashboard hour chart + public-only** — full trade-level fields without widening public exposure (optional additive RPC or owner-only row sample).
- **Psychology scope “all time”** — bounded owner journal rows by scope fingerprint (reuse `rpc_v1_trades_owner_rows` pattern).

No migrations applied in P2-004.

---

## 6. Financial verification (staging)

| Check | Result |
|--------|--------|
| `staging:p2-004-verify` | **Pass** — V3 all preset **6769.73**; year daily summary **6769.73** |
| `staging:p2-002-verify` / `p2-003-verify` | **Pass** |
| MF1-01 | **250.5** (p2-003) |

---

## 7. Performance (RPC probes, staging primary Pro)

| Path | Notes |
|------|--------|
| Year `daily_range` (2025) | ~73ms, ~39KB, 87 day rows |
| Custom wide range | ~71ms |
| Trades V2 87 rows | 3 pages, ~74KB / ~453ms (p2-003) |

Application render metrics: not claimed; browser verification still pending.

---

## 8. Cache / invalidation

Unchanged P2-001–003 chain: `invalidateTradesCache` → analytics + trades list epochs. Daily range + dashboard V3 caches invalidated on analytics revision bumps.

---

## 9. Tests and build

| Command | Result |
|---------|--------|
| `staging:p2-001-closure` | Pass |
| `test:analytics-phase1b` | 38 pass |
| `test:wp000d-isolation` | Pass (prior) |
| `npx tsc --noEmit` | Pass |
| `npm run build` | Pass |

---

## 10. Integrated journal readiness

With five local flags ON, session + dashboard V3 + calendar V2 + trades V2 + summary V2 share staging analytics revision and avoid automatic full-history hydration on primary journal routes.

---

## 11. Recommended next package — **P2-005**

1. Psychology analytics bounded scope loader (flags ON).
2. Wire `rpc_v1_trade_detail_owner_comparison` (approval + UI hookup).
3. Profile/export explicit full-export path documentation.
4. Browser-integrated performance suite + MF regression matrix.

---

## Key modules

- `lib/analytics/dashboardAnalyticsV3ScopeBundle.ts`
- `lib/calendar/useCalendarV2YearData.ts`
- `lib/trades/tradesListV2Mode.ts`
- `lib/trades/useAnalystTradeCatalog.ts`
- `lib/analytics/useAccountLifetimeRealizedPnL.ts`
- `supabase/staging/scripts/p2-004-verify.mjs`