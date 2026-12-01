# IMP-12B — Backtesting Web V2 (Pass 1)

**Status:** Implemented — verification pending (PO visual & functional review)  
**Date:** 2025-12-01  
**Authority:** Native iOS V1.1 `BacktestLab/` · existing web `/backtest` contracts

---

## 1. Investigation summary

### Canonical references read

Playbook, design system (`11-web-v2-design-system.md`), application inventory, iOS/web parity, protected dependency registry, state ownership, mutation impact matrix, and implementation reports for Dashboard (02 family), Trades (03B), Add/Edit Trade (03D), Calendar (03E).

### Native functionality inventory (confirmed V1.1)

| Capability | Native | Web pre-IMP | Web Pass 1 |
|------------|--------|-------------|------------|
| TraxPro gate | ✓ | ✓ | ✓ (unchanged `useProGate`) |
| Account filter (backtest-eligible only) | ✓ | ✓ dropdown | ✓ + **Manage Accounts** |
| Strategy filter | ✓ menu | ✓ | ✓ primary mobile / dialog desktop |
| Time filter (presets + custom sheet) | ✓ | Date range fields | **Preserved** date fields (web convention) |
| Equity hero + cumulative P&L curve | ✓ | ✓ `DashboardEquityCurve` | ✓ bounded V2 plot |
| Metric strip / performance cards | ✓ | Stats grid | ✓ strip + extended grid |
| Dashboard charts (session, weekday, hour, L/S, hold) | ✓ | **Not on web** | **Gap (documented)** |
| Dashboard insights sections | ✓ | Partial via report section | **Unchanged** |
| Strategy / instrument leaderboards | ✓ | ✓ Strategies tab | ✓ |
| Setup tag leaderboard | ✓ | **Absent** | **Gap (documented)** |
| Chart drill-down sheets | ✓ | **Absent** | **Gap (documented)** |
| Equity drawdown settings (per backtest account) | ✓ | **Absent** | **Gap (protected / native settings)** |
| Backtest calendar | ✓ toolbar | ✓ tab | ✓ |
| Trade list + review queue | ✓ | ✓ Trades tab | ✓ |
| Journal share from lab | ✓ | Performance share modal | ✓ |
| Trade add/edit (backtest account only) | ✓ | `InputTradeForm` | ✓ |
| Trade delete + confirm | ✓ | ✓ | ✓ |

### Web-only capabilities preserved

- Tabbed sections (Overview / Strategies / Calendar / Trades & Review).
- Review + documentation filters and review queue UX.
- Strategy comparison chart and trading report section.
- Demo mode sample backtests.

### Parity gaps (explicit deferrals)

| Gap | Class | Notes |
|-----|-------|-------|
| Dashboard mosaic charts + drill-down | B | Native reuses `DashboardChartsSection`; web would need scoped backtest chart bucket pipeline — Pass 2/3 |
| Setup tag leaderboard | B | Native `setupTagLeaderboard`; no web analytics helper |
| iOS time preset menu vs web date inputs | C | Acceptable web convention; same filter semantics |
| Equity drawdown limit per backtest account | B | Native sheet on selected backtest account — settings parity Pass 2 |
| Single-scroll vs tab layout on desktop | C | Product: tabs retained; overview uses desktop split for equity + KPIs |

---

## 2. Account isolation (verified in source)

| Surface | Mechanism | Status |
|---------|-----------|--------|
| Backtest page analytics | `selectBacktestTrades` / `isBacktestTrade` on owner RPC rows | ✓ source |
| Dashboard / calendar journal | `excludeBacktestTrades` / `isBacktestTradeRow` | ✓ source |
| Psychology / scorecard hydration | Filters `mode !== 'backtest'` | ✓ source |
| DM / room trade pickers | `isBacktestTradeRow` filter | ✓ source |
| Account picker on lab entry | `accountPickerScope="backtest_only"` | ✓ source |
| Account filter options | `buildBacktestAccountFilterOptions` — category `Backtest` or `mode === backtest` | ✓ source |
| Leaderboard / profile / achievements | Excluded via shared trade filters (no web change in this IMP) | ✓ source review |

**Defects found:** None requiring web-only fix in this pass. No RLS/RPC/schema changes.

**Data access:** Trades via `rpcTradesOwnerRows` only (authorized owner read). Accounts via `ensureAccountsLoaded` / cache — same as pre-IMP.

---

## 3. Deliverables (files)

| Path | Role |
|------|------|
| `app/backtest/backtestV2Canvas.css` | `[data-tt-backtest-v2]` semantic canvas, chart bounds, glass neutralization |
| `app/backtest/page.tsx` | V2 shell, load guard, overview composition |
| `app/backtest/backtestLabTheme.css` | Remove backdrop blur on cards |
| `app/components/backtest/BacktestLabToolbar.tsx` | Compact actions, manage accounts, desktop filters dialog |
| `app/components/backtest/BacktestLabDesktopFiltersDialog.tsx` | Secondary filters (desktop) |
| `app/components/backtest/BacktestLabOverviewPanel.tsx` | Desktop equity + KPI split |
| `app/components/backtest/BacktestLabStatsGrid.tsx` | Metric strip, aside, semantic P&L colors |
| `app/components/backtest/BacktestLabEquityCurve.tsx` | `v2HeroEmbed` + bounded plot |
| `lib/backtest/backtestLabLoadGuard.ts` | Stale load discard |
| `lib/backtest/backtestLabLoadGuard.test.ts` | Unit test |

**Unchanged contracts:** `lib/backtestLabFilters.ts`, `lib/backtestLabAnalytics.ts`, `lib/backtestLabEquityCurve.ts`, `deleteUserTrade`, `updateBacktestTradeReviewed`, TraxPro / Stripe / StoreKit, Supabase schemas.

---

## 4. Layout decisions

- **Shell:** `AUTH_PAGE_CONTAINER_CLASS`, `data-tt-backtest-v2`, no `tt-phase3-dark` gradient or duplicate H1 (shell title “Backtesting” via `desktopShellPageTitle`).
- **Desktop overview (`≥1024px`):** KPI strip → equity (2/3) + key statistics aside (1/3) → extended stat grid → report section.
- **Mobile:** Preserved tab hierarchy; stats grid + stacked equity; filters in collapsible “More filters”.
- **Charts:** `ChartWhenSized` / `v2HeroEmbed` inside `tt-backtest-v2-equity-plot` max heights — no unbounded ResizeObserver growth.

---

## 5. Account management

- Account select includes **All backtest accounts**, eligible accounts from trades + account cache, divider, **Manage Accounts** → `/settings#trading-accounts` (native `onManageAccounts` parity).
- Create/rename/archive/delete remain in settings + `InputTradeForm` account picker (`backtest_only`) — no new account RPCs.

---

## 6. Analytics definitions

Reused without formula changes:

- `computePeriodTradeStats`, `computeTradeExpectancy`, `computeMaxDrawdown`
- `buildBacktestLabEquityChartData` (cumulative P&L, not live balance)
- `buildBacktestStrategyLeaderboard` / `buildBacktestInstrumentLeaderboard`

Profit factor ∞ handling unchanged (`profitFactorInfinite` → UI `∞`).

---

## 7. State & performance

- `createBacktestLabLoadGuard()` bumps on each `loadBacktests`; stale RPC responses do not overwrite newer loads.
- Filter-derived analytics remain `useMemo` on client trade pool (pre-IMP architecture; IMP-12 data path deferred).
- No refetch on appearance or viewport change.

---

## 8. Verification

| Check | Result |
|-------|--------|
| Unit test `backtestLabLoadGuard` | **Pass** |
| `npx tsc --noEmit` (backtest paths) | **No errors** in touched files |
| ESLint on touched backtest files | Pre-existing React Compiler memo warnings on `page.tsx` `loadBacktests` deps (unchanged pattern) |
| `npm run build` | **Fail** — unrelated `PsychologyCoachChat.tsx` TS error (IMP-05B blocker; not modified in IMP-12B) |
| Browser RTV (auth) | **Not run** — PO review required |
| Cross-platform numeric RTV | **Not run** |
| iOS sync create/edit trade | **Not run** |

---

## 9. Protected-path confirmation

No changes to: `native-ios/`, `supabase/migrations`, RLS, RPC contracts, entitlements billing, feature flags, shared account classification, or trade mutation APIs.

---

## 10. Pass 2 / Pass 3 backlog hooks

See [22-web-v2-refinement-backlog](./22-web-v2-refinement-backlog.md) §Backtesting.

**Pass 2:** Browser RTV (3 appearances × sidebar), portaled modal token pass, strategies tab card tokens, review queue contrast.  
**Pass 3:** Optional dashboard-chart parity for backtest scope, setup-tag leaderboard, numeric RTV vs iOS, server-side trade window if IMP-12 data architecture approved.

---

## 11. Engineering lessons

1. **Canvas first** — Retire `analyticsDesktopTheme` gradient before tuning components; scope with `[data-tt-backtest-v2]` + `body:has()` for portaled selects.
2. **Overview split** — Reuse `DashboardEquityCurve` `v2HeroEmbed` inside fixed-height host (Dashboard IMP-02J pattern).
3. **Filter UX** — Primary scope (account + dates) on toolbar; secondary filters in dialog on desktop (Trades pattern).
4. **Isolation** — Keep trade selection on `isBacktestTrade` + account category; do not widen dashboard pickers.
5. **Load guard** — Owner RPC refresh without generation token risks entitlement/account race overwrites.

---

**Stop gate:** No commit, push, or deploy. Awaiting PO visual and functional review.