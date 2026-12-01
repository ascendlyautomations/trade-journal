# IMP-03E — Calendar V2 & Native Functionality Parity (Pass 1)

**Status:** Implemented — verification pending (PO review)  
**Date:** 2025-11-30  
**Scope:** Web `/calendar` only — no native iOS, Supabase, flags, or global palette changes.

---

## 1. Native Calendar functionality inventory

| Area | Native (iOS V1.1) | Web before | Web after (Pass 1) |
|------|-------------------|------------|-------------------|
| Account filter + copy groups | `OwnerAccountFilterDropdown`, copy panel, All Copy Trading | `CustomSelect`, single accounts only | `TradeAccountPicker` `filterLayout="v2"`, copy groups + **All Copy Trading Accounts** |
| Copy metrics dedupe | `shouldDedupeCopyMetrics` for copy-all / copy-group | None (double-count risk) | `prepareTradesForCalendarAggregation` + `dedupeCopyTradedTradesForMetrics` |
| Mode filter | Eval/Funded/Live (no backtest on calendar grid) | Included backtest mode | Aligned with Trades bar (`live`/`funded`/`eval`); backtest excluded from aggregation |
| Month grid | P&L, trade count, outcome tint, today/selected borders | P&L + trade count, no breakeven/today | Outcome tints, breakeven, today ring, compact `1 tr` / `N tr` |
| Year view | Native year scope | Mobile only (`md:hidden`) | Month/year toggle on **desktop and mobile** |
| Weekly row totals | Native week summaries | Present | V2 tokens + signed P&L format |
| Selected day | Stats + trade list + detail nav | Same structure, legacy styling | V2 panel + existing `TradesPageTradeCard` list |
| Dashboard → Calendar account | `DashboardDestinationAccountFilterSeed` | None | `sessionStorage` one-shot seed from Dashboard Calendar link |
| Trading day | 6 PM ET rollover via `TradingCalendarDay` | `getTradingDayKey` on client cache | Unchanged contract; tests extended |
| Analytics V2 RPC | When flag on | Not wired (Pass 3) | Still client cache — documented |

---

## 2. Functionality parity achieved

- Copy-trading scope: individual accounts, copy groups, **all copy trading** filter key `copy-trading-all`.
- Calendar P&L aggregation dedupes copy siblings when scope requires it (matches native aggregator).
- Dashboard account filter handoff consumed once on calendar mount.
- Year overview available on desktop.
- Backtest rows excluded from calendar performance buckets (native parity).
- Futures trading-day bucketing unchanged (`resolveTradingTimeSourceForKey` + `getTradingDayKey`).

**Not in Pass 1:** `calendarAnalyticsV2` RPC cutover (FIND-03A-031), numeric RTV vs iOS, mobile dashboard calendar icon seeding (only desktop filter-bar Calendar link seeds today).

---

## 3. Desktop and mobile layout changes

- Legacy full-page gradient replaced with `[data-tt-calendar-v2]` canvas (`calendarV2Canvas.css`).
- Unified `CalendarV2Toolbar`: account, mode, month/year scope, period navigation, Today / This Year.
- Preserved **2fr / 1.4fr** month grid + right stats/trades column on `md+`.
- Mobile keeps bottom-sheet-style day flow via hiding right column until day selected (unchanged behavior).

---

## 4. Monthly and yearly views

- **Month:** V2 day cells, unified weekday header, week totals.
- **Year:** `MobileWebCalendarYearView` shared across breakpoints; month pick returns to month scope.

---

## 5. Account and Copy Trading behavior

- Reuses Trades account picker semantics and lazy `useCopyTradingGroups`.
- `tradeVisibleInCalendarFilters` extended for copy-group IDs and copy-trading-all linked accounts.
- List grouping rules **not** forced onto calendar; dedupe applies only for copy-all / copy-group scopes.

---

## 6. Selected-day experience

- Right column: day stats + chronological trade cards (edit/delete/analyze/share/reel) unchanged functionally.
- V2 panel surfaces and typography.

---

## 7. Trading-day calculation verification

Unit tests (`lib/calendarTradingDay.test.ts`): Sunday evening roll-forward, pre-6pm same day, month boundary at 6 PM ET.  
**Pass 3:** DST edge matrix, side-by-side iOS numeric RTV.

---

## 8. Appearance migration

- Scoped neutralization under `[data-tt-calendar-v2]`.
- Toolbar controls use `--tt-control-height`, bordered nested surfaces (Light Mode white cards).
- Portaled account menus inherit `tt-trades-v2-portaled-menu` via picker `filterLayout="v2"`.
- Year summary mobile cards still use legacy mobile card classes — **P2** token pass (`FIND-03A-021`).

---

## 9. Tests and build results

| Check | Result |
|-------|--------|
| `npm run build` | **Pass** (2025-11-30) |
| `lib/calendarTradeAggregation.test.ts` | 4 tests pass |
| `lib/calendarTradeVisibility.test.ts` | +1 copy-all scope test |
| `lib/calendarTradingDay.test.ts` | 3 tests pass |
| `lib/dashboardDestinationAccountFilterSeed.test.ts` | 1 test pass |

**Incidental fix:** `DashboardHourTimeline.tsx` used `resolvedPlotHeight` for TS-safe bar math (unblocks build; no layout change).

---

## 10. Actual browser verification

**Not run** in agent environment (no authenticated session). PO should verify: three appearances, sidebar expanded/collapsed, account/copy filters, year scope, dashboard seed, day selection, trade navigation.

---

## 11. Remaining limitations

- Client trade cache only; no `calendarAnalyticsV2` bootstrap.
- Mobile web dashboard header calendar icon does not stage account seed (desktop Calendar link does).
- Year view mobile card styling not fully re-skinned under V2.
- Win rate on individual day **cells** not shown (native shows P&L + trade count only — web matches).

---

## 12. Lessons learned and preventative measures

| Lesson | Prevention |
|--------|------------|
| Calendar toolbar duplicated legacy `CustomSelect` + mobile-only year | Single `CalendarV2Toolbar`; year scope on all breakpoints |
| Copy scope without dedupe inflated day P&L | Central `prepareTradesForCalendarAggregation` |
| Dashboard account scope dropped on `/calendar` | Session one-shot seed + consume on mount |
| Breakeven days looked like empty days | Explicit `outcome` + `tt-calendar-v2-day-cell--breakeven` |

Playbook updated: § Calendar lessons (IMP-03E).

---

## 13. Protected-path confirmation

No changes to: `native-ios/`, `supabase/migrations`, shared RPCs, feature flags, billing, global appearance palettes, sidebar/global header.

**Key paths:** `app/calendar/page.tsx`, `app/calendar/calendarV2Canvas.css`, `app/components/calendar/CalendarV2Toolbar.tsx`, `lib/calendarTradeAggregation.ts`, `lib/dashboardDestinationAccountFilterSeed.ts`, `lib/tradeAccountSelection.ts` (copy-all key), `app/components/TradeAccountPicker.tsx`, `app/components/dashboard/DashboardFilters.tsx`.