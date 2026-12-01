# IMP-03B — Trades List V2 & Functional Parity — Implementation Report

**Date:** 2025-11-30  
**Status:** Complete — **awaiting product owner review**  
**Preflight:** [23-imp-03a-trades-ecosystem-preflight](./23-imp-03a-trades-ecosystem-preflight.md)

---

## 1. Class A findings corrected

| ID | Fix |
|----|-----|
| **FIND-03A-001** | Removed `!nativeIos` sort gate; sort applies on all web via `buildTradesPageDisplayPipeline` + desktop sort `<select>`. |
| **FIND-03A-002** | Search/sort run on full date/account-scoped set **before** `groupTradesForTradesPageDisplay` and pagination slice. Mobile surface no longer re-filters the paginated slice. |
| **FIND-03A-005 / FIND-02G-009** | `dashboardChartDrilldownScopeMatches` clears bucket when account/date/public scope diverges from drilldown seed; manual clear preserved; `?trade=` reveal clears drilldown. Session handoff still one-shot via `consumeDashboardChartDrilldown` (sessionStorage cleared on consume). |
| **FIND-02G-007** | `DashboardMobileProTabs` wires `MobileWebDashboardHourTimeline` `onSelectBar` → `onChartDrilldown`. |

---

## 2. Native filter parity (Pass 1 scope)

Implemented in shared `lib/tradesPageFilters.ts` + UI in `TradesAdvancedFilterFields` (mobile filter sheet + desktop dialog):

| Filter | Native semantics | Web |
|--------|------------------|-----|
| Account + copy groups | Existing picker | Unchanged |
| Account mode | Live/funded/eval | Unchanged (`TradeFilterBar`) |
| Date / timeframe | Dashboard-aligned | Unchanged |
| Session | `TradingSessionLabel` canonical match | `sessionFilter` |
| Symbol | Case-insensitive **equal** | `symbolTicker` |
| Setup | Case-insensitive **equal** on `strategy` | `setupStrategy` |
| Hold duration | iOS bucket seconds ranges | `tradesPageHoldDuration.ts` |
| Direction | long / short | `directionFilter` |
| Result | all / wins / losses / **breakeven** | `resultFilter` |
| Visibility | any / public / private | `visibilityFilter` (+ legacy **Public** toolbar toggle preserved) |
| Pictures only | `image_url` present | `pictureOnly` |
| Search | ticker, notes, strategy, session, account name | `tradeMatchesTradesPageSearch` |
| Sort | 8 keys incl. best win / worst loss | `tradesSort.ts` extended |

Draft/apply filter sheet pattern: desktop **More filters** dialog; mobile sheet retains account/date + advanced block.

---

## 3. Search and sorting implementation

**Pipeline order** (`lib/tradesPagePipeline.ts`):

1. Authorized cache trades (exclude backtest)  
2. Account/mode/date/public scope (`filterTradesForPerformanceSharePool` + time filter)  
3. Chart bucket (if active + scope-compatible)  
4. Result + advanced filters  
5. Search  
6. Sort  
7. Copy-group grouping  
8. UI pagination (`visibleCount`)

---

## 4. Dataset and pagination limitations

| Topic | Status |
|-------|--------|
| Data source | `useCachedTrades({ fullHistory: true })` → existing `ensureTradesLoaded` REST cache (**unchanged**). |
| Search/sort parity | Operates on **all rows currently loaded in cache**, not server-paginated tail beyond cache completeness. |
| `isTradesHistoryComplete` | If false, search may miss trades not yet fetched — **documented**; no new RPC or flags enabled. |
| UI pagination | Still client “Load more” (10-step) on **grouped** list items. |

---

## 5. Copy Trading behavior

- **Grouping:** unchanged `groupTradesForTradesPageDisplay`.  
- **KPI strip:** `dedupeCopyTradedTradesForMetrics(eligibleTrades)` before win rate / P&L / avg RR.  
- **Search/sort:** applied to flat trades before grouping; representative row drives group sort order.

---

## 6. Trade row and card improvements

**Pass 1:** No card/table column redesign (per PO: preserve layout). Cards continue to surface ticker, P&L, R:R, account/copy context, screenshots, actions. Advanced filters improve **which** trades appear.

---

## 7. Desktop and mobile appearance

- Page scope: `data-tt-trades-v2` + `tradesV2Canvas.css` (token focus rings).  
- Desktop: search bar, sort select, **More filters** dialog with semantic tokens.  
- Mobile: search + filter sheet advanced fields; chips for active advanced filters.  
- Legacy `tradesNativeTheme.css` retained; full token migration → Pass 2 (P2-TRD-001).

---

## 8. Dashboard carryover

- **FIND-02G-007:** Mobile Pro hour chart drilldown wired.  
- **FIND-02G-009:** Implemented on trades page (see §1).

---

## 9. Preserved workflows

List/photos layouts, modals, edit/delete/import, performance share, drilldown banner, trade detail navigation, Quick Trade, reels — **unchanged routes and handlers**.

**Out of scope (IMP-03C/D/E):** Trade detail redesign, Add/Edit unification, Calendar.

---

## 10. Tests, lint, build

| Check | Result |
|-------|--------|
| `npm run build` | **Pass** |
| Unit tests | `npx tsx --test` — **6 pass** (`tradesPagePipeline`, `tradesSort`, `dashboardChartDrilldownScope`) |
| ESLint | Not full-repo; touched files compile under `tsc` |

---

## 11. Runtime verification

**Authenticated browser:** **Not run** in this session (no test credentials in agent environment).

Recommended PO matrix: desktop/mobile search across load-more boundary, drilldown + scope change, copy-group account filter, three appearances, hour chart drilldown (Pro mobile).

---

## 12. Remaining functionality gaps

| Gap | Class | Target |
|-----|-------|--------|
| Native iOS filter sheet still lacks new advanced fields in **native wrapper** only | B | Native shell follow-up or accept web-only advanced filters |
| Desktop W/L toggle vs breakeven in advanced dialog | B | Pass 2 UX |
| `tradesList` V2 RPC / server search | D | Pass 3 |
| Trade detail / add-edit gaps | A/B | IMP-03C/D |

---

## 13. Pass 2 / Pass 3 backlog

- P2-TRD-001..004 (visual, toolbar shortcuts) — unchanged.  
- P3-TRD-001..003 — data path RTV.

Close or downgrade backlog: **P1-TRD-001, 002, 005**; partial **P1-TRD-006** (core dimensions in Pass 1; native filter sheet parity on native-ios webview advanced fields optional).

---

## 14. Files modified

**Core logic:** `lib/tradesPageFilters.ts`, `lib/tradesPageHoldDuration.ts`, `lib/tradesPagePipeline.ts`, `lib/tradesSort.ts`, `lib/dashboardChartDrilldownScope.ts`, `lib/mobileWebTradesPresentation.ts`, `lib/performanceShare.ts`, `lib/tradesSelectedTrade.ts`  
**Tests:** `lib/tradesPagePipeline.test.ts`, `lib/tradesSort.test.ts`, `lib/dashboardChartDrilldownScope.test.ts`  
**Trades UI:** `app/(app)/trades/page.tsx`, `tradesV2Canvas.css`, `TradesPageMainContent.tsx`, `TradesAdvancedFilterFields.tsx`, `TradesDesktopFiltersDialog.tsx`, `MobileWebTradesSurface.tsx`, `MobileWebTradesFilterSheet.tsx`  
**Dashboard:** `DashboardMobileProTabs.tsx`, `DashboardCharts.tsx`  
**Native iOS webview types:** `NativeIosTradesFilterSheet.tsx`

---

## 15. Protected-path confirmation

**No changes** to `native-ios/`, `supabase/`, shared BFF/RPC definitions, feature flags, billing, auth, or application shell.