# Phase 2 — Financial parity findings

**Date:** 2025-12-04  
**Authority:** [MF-001](./08-master-findings-register.md), [75-mf-001-analytics-clarification](./75-mf-001-analytics-clarification.md), [84-consolidated-financial-correctness](./84-consolidated-financial-correctness-inventory.md)

**Status:** Definitions unchanged — adopt server contracts; do not silently alter formulas.

---

## WP-000E deterministic anchors (**fixture-verified**)

From `supabase/staging/fixtures/wp000e/manifest.json`:

| Anchor | Value | Use |
|--------|-------|-----|
| Primary trade count | **87** | List bootstrap pagination |
| Total PnL (fixture scope) | **6769.73** | MF-001 portfolio rollup |
| MF1-01 trade id | `03e00f67-5438-4e54-8f2e-be9969f32534` | Single-trade PnL |
| MF1-01 PnL | **250.50** | Row-level parity |

**Not verified in this audit:** iOS app or browser UI displaying these numbers (**U** RTV).

---

## Path classification (MF-001)

| Metric / surface | Web path today | iOS path | Parity class |
|------------------|----------------|----------|--------------|
| Dashboard KPI presets | Client `useDashboardAnalytics` on cached trades | `rpc_v1_analytics_dashboard_bootstrap_v3` | **B → A** after Phase 2 loader |
| Win rate / profit factor | Client math | Server V3 bundles | **A risk** until cutover |
| Equity curve / drawdown | `DashboardCharts` derived | Chart RPCs + V3 blocks | **B** |
| Calendar day PnL | `calendarTradeAggregation` | `analytics_daily_range_bootstrap` | **A risk** (18:00 ET semantics) |
| Trading day boundary | Web client calendar day | `analytics_calendar_day` NY civil | **A risk** ([75](./75-mf-001-analytics-clarification.md)) |
| Streaks | Client | Server insights block | **B** |
| Session attribution | Partial client | Trade summary session field | **D** until migration 15 applied |
| Account / combined filters | Client filter | Server `p_account_id` / combined visibility | **D** forward 17–18 |
| Copy-traded positions | Fixture unsupported | iOS rules | **U** — add fixture scenario |
| Prop firm profitability | Page + prop firm RPC when ON | Prop firm bootstrap | **C** — flag OFF on web |
| Trading payouts | IMP-18A presentation | iOS native | **C** — verify dedupe rules server-side |
| Expense totals | IMP-18B client sums | iOS analytics | **C** |
| Scorecard | Same trade cache as dashboard | Analytics V3 presets | **B** |
| Profile public stats | `profile_statistics_bootstrap` | Profile analytics v2 | **C** dual contracts |
| Trading rules / psychology | Rules from prefs + trades | Analytics + check-in RPCs | **C** |

---

## Duplicated calculation implementations

| Logic | Locations | Recommendation |
|-------|-----------|----------------|
| PnL rollups | `useDashboardAnalytics`, calendar agg, scorecard, analyst | **Consume V3 + daily range RPC** |
| Win rate | Client helpers | Remove from dashboard path when V3 ON |
| R:R realized | Trade rows client | Use TradeSummary v2 from list bootstrap |
| Expense/payout charts | IMP-18 pages | Invalidate from prop firm bootstrap when ON |

---

## Additional fixture scenarios (recommended)

| ID | Scenario | Purpose |
|----|----------|---------|
| MF-02 | Trades spanning **18:00 ET** boundary | Day bucket parity |
| MF-03 | Multi-account with `show_in_dropdowns` false | Combined analytics (forward 17–18) |
| MF-04 | Copy-trading group | Scope filters |
| MF-05 | Empty month + burst month | Calendar V2 sparse grids |
| MF-06 | Expense + payout same week | Net profitability |

---

## Verification protocol (Phase 2 exit)

1. Sign in `wp000e-primary-pro@example.com` on staging preview (SSO).
2. Capture dashboard presets, calendar month **Oct 2025**, trades list total PnL.
3. Compare to SQL/RPC JSON snapshot (read-only script) — same definitions.
4. Optional: TestFlight staging build for iOS numeric compare ([93](./93-runtime-verification-authorization-matrix.md)).

**Do not** change financial definitions without PO + iOS architecture review.