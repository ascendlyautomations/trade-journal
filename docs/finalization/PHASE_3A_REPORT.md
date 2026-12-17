# Phase 3A — Trading data reliability and backend parity (report)

**Branch:** `work/phase3-data-parity`  
**Baseline:** `2e5d959328755ccdc2a5a1ddb26851747354d14f`  
**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-phase3-data-parity`  
**Agent 1 isolation:** no changes to main workspace `trade-journal` @ `release/finalization-rc1`

## Summary

| Area | Outcome |
|------|---------|
| PAR-002 | **Fixed** — legacy all-time / custom dashboard metrics blocked until `analyticsHistory` completes |
| PAR-012 | **Implemented** — `PARITY_FIXTURE_V1` bundle + TS tests + Swift decoder stub |
| PAR-003 | **Documented** — consumer inventory + policy A/B/C recommendation (no code policy change) |
| PAR-004 | **Documented** — null P&L proposal + fixture `pending_approval` (no SQL change) |
| PAR-007 | **Partial** — `104-phase-2-backend-flag-readiness.md` activity + V3 flag corrections |
| Backend V2 rollout | Checklist only — no activation |
| Tests | `test:parity-v1` 32 pass; `test:analytics-phase1b` 56 pass |

## Commits (independent)

| Commit | Scope |
|--------|-------|
| _(see git log below)_ | Documentation archive and finalization docs |
| _(see git log below)_ | Parity fixtures and consumers |
| _(see git log below)_ | PAR-002 legacy dashboard completeness guard |

## PAR-002 — Incomplete trade history

**Reproduced (S):** Legacy dashboard uses client-side aggregation over `deferredTradesExcludingBacktest`. Stage-1 cache caps at `INITIAL_TRADES_LIMIT = 120` while `analyticsHistory` continues; all-time scope could show partial totals with `loading: false` on surrounding page chrome.

**Guards already present:** `isAnalyticsHistoryComplete`, `journalScopeRequiresCompletePagination`, V3 path when eligible.

**Fix:** When V3 is not eligible and scope requires complete history, `useDashboardAnalyticsSource` feeds an empty trade list to legacy analytics until `isAnalyticsHistoryComplete(userId)` is true; exposes `legacyAnalyticsHistoryPending` and extends dashboard loading skeleton.

**Not changed:** Feature flag defaults, `analyticsHistory` fetch policy, V3 loaders.

## PAR-003 — Calendar day semantics (no policy change)

### Consumers

| Symbol | Web / TS | iOS | SQL |
|--------|----------|-----|-----|
| `analytics_calendar_day` | `analyticsCalendarDay()` | `AnalyticsCalendarDay.swift` | `public.analytics_calendar_day` |
| `analytics_legacy_trading_day_key` | `analyticsLegacyTradingDayKey()` | shadow compare / docs | SQL function same name |
| `getTradingDayKey` | `formatDate.ts`, `calendarTradeAggregation.ts`, `mobileWebCalendarYear.ts`, psychology helpers | `DashboardTradingDayKey.swift` | via legacy key function |
| `getPropfirmTradingDay` | `propfirmMetrics.ts` | `PropFirmMetrics.swift` | prop paths use legacy 18:00 semantics |

**Web behavior today:** Calendar V2 / Dashboard V3 / `trade_daily_stats` use **ET civil day**. Legacy web calendar aggregation and prop firm use **18:00 America/New_York** session day.

**Tests:** `analyticsCalendarDay.test.ts`, `PARITY_FIXTURE_V1` cases `civil-vs-session-monday-evening`, `overnight-et`.

### Policy options (recommendation)

| Option | Summary | Complexity | Recommendation |
|--------|---------|------------|----------------|
| **A** | Journal calendar uses Eastern **civil** dates | Low for V2/V3; high migration for legacy calendar UI | **Preferred** for analytics parity with SQL |
| **B** | Journal uses **futures session** (18:00) dates | Requires rewriting `trade_daily_stats` keys and V3 RPC bounds | Reject unless product explicitly wants session journaling |
| **C** | User-selectable convention | UI + double cache keys + historical backfill | Defer; use A as default with prop firm remaining on B |

**Approval gate:** Product must confirm A before rewriting legacy calendar UI or invalidating historical daily aggregates.

## PAR-004 — Null P&L

**Reproduced:** Legacy web (`knownPnl`) excludes null from win-rate denominator; SQL aggregation uses `coalesce(pnl,0)` for win/loss/breakeven buckets (`trade_daily_stats` foundation migration).

**Proposed policy:** Unknown P&L stays unknown — not silently breakeven.

**Implications if approved:** Win rate, breakeven count, profit factor, equity curve, streaks, and daily rollup rows must exclude or branch null closed trades consistently on web and SQL.

**Fixture:** `null-pnl-semantics` in `PARITY_FIXTURE_V1` marks SQL expectations `pending_approval`.

## PAR-007

- **Activity:** Bootstrap wired on RC (`app/notifications/page.tsx`, `activityBootstrapRepository`) — matrix updated.
- **V3 / Calendar V2 / tradesList:** Present in `flags.ts`; doc no longer lists as “missing web key.”
- **Runtime verified:** Still requires staging RTV — source + unit tests alone do not count as RTV.

## Test evidence

```
npm run test:parity-v1        → 32/32 pass
npm run test:analytics-phase1b → 56/56 pass
```

## Remaining gates

1. Product approval: PAR-003 calendar policy (recommend **A**).
2. Product approval: PAR-004 null P&L + historical backfill plan.
3. Agent 1: Phase 2B security reconciliation before staging flag ladder ([BACKEND_V2_ROLLOUT_PLAN.md](./BACKEND_V2_ROLLOUT_PLAN.md)).
4. No SQL migrations or env activation in this phase.

## Rollback

- **PAR-002:** Revert commit touching `useDashboardAnalyticsSource.ts` / `legacyAnalyticsCompleteness.ts`.
- **Fixtures:** Remove `test:parity-v1` from CI; bundle is inert without consumers.
- **Docs:** Informational only.