# IMP-02C — Dashboard visual correction report

**Date:** 2025-11-30  
**Status:** Implemented — pending PO visual approval  

## 1. Root cause — broken desktop grid

`dashboardCanvas.css` applied `display: flex; flex-direction: column` to **every** `.tt-dash-v2` element. `DashboardV2HeroPerformance` used `tt-dash-v2` on the **same node** as `display: grid`, so flex won and the equity/performance columns stacked full-width. Breakpoint was also `lg` (1024px) instead of `md` (768px) with the desktop shell.

**Fix:** Renamed stack utility to `.tt-dash-v2-stack` / `.tt-dash-v2-main`. Hero uses dedicated `.tt-dash-v2-hero-grid` with `3fr / 2fr` from **768px** (`dashboardV2Canvas.css`).

## 2. Root cause — inconsistent appearance

Legacy `dashboardCanvas.css` glass rules (`border-white/10`, `bg-white/5`, `backdrop-blur`) continued to apply inside `[data-tt-dashboard-canvas]`, fighting Web V2 `--tt-*` tokens on V2 components. Nesting full `TradeFilterBar`'s glass shell in the V2 toolbar amplified navy/gray mismatch.

**Fix:** `dashboardV2Canvas.css` scopes token remaps and chart/surface overrides under `[data-tt-dashboard-v2]`. V2 toolbar no longer wraps `TradeFilterBar`; uses `TradeAccountPicker`, `CustomSelect`, and a single `DashboardTimeframePicker` button.

## 3. Root cause — broken filter toolbar

`DashboardV2FilterBar` placed full `TradeFilterBar` (`flex-1`, glass card) beside a duplicate period chip → overlapping containers, stretched dropdowns, duplicate 30D/timeframe UI.

**Fix:** Rebuilt toolbar: left account / mode / **one** date button / scope sheet; right Reports, Payouts, overflow (share, public, gear). No decorative outer card.

## 4. Corrected layout

| Region | Behavior |
|--------|----------|
| Toolbar | Compact row, content-sized controls |
| Quick actions | `tt-dash-v2-quick-actions` 2-col max ~42rem |
| Hero | 60/40 grid, equity ~220–240px chart height |
| Performance | 2×2 primary + 2-col detail grid |
| Discipline | `tt-dash-v2-discipline-grid` |
| Charts | Responsive mosaic CSS on `.tt-dash-2` / `.tt-dash-3` |
| Footer | Journal + reports only (`presentation="v2Journal"`) |
| Insights | Single column in `tt-dash-v2-insights` (legacy duplicate block removed) |

## 5. Legacy styling removed/replaced

- V2 filter: no `TradeFilterBar` glass on desktop  
- Removed pro-branch duplicate `DashboardAnalytics` + `DashboardInsights` tablet stack  
- `DashboardDesktopLower`: `v2Journal` mode drops duplicated deeper analytics + duplicate insight cards  

## 6. Duplicate analytics consolidation

| Was duplicated | Now |
|----------------|-----|
| Weekday / long-short / hold in mosaic + lower | Mosaic only; lower depth removed |
| Symbol performance mosaic + analytics grid | Mosaic chart block + symbol-only `DashboardAnalytics` |
| Insights in lower + `DashboardInsights` | `DashboardInsights` in V2 stack only |
| Psychology slot in lower | Desktop slot in insights stack only |

**Preserved:** R:R targeting (mobile pro tabs + reports); direction/hold **detail tables** removed from lower — summary charts remain in mosaic. Journal, reports panel, recent trades.

## 7. Files modified

- `dashboardV2Canvas.css` (new)  
- `dashboardCanvas.css` (stack class rename)  
- `page.tsx`  
- `v2/DashboardV2FilterBar.tsx`, `DashboardV2HeroPerformance.tsx`, `DashboardV2ChartsMosaic.tsx`, `dashboardV2Styles.ts`  
- `DashboardDesktopLower.tsx`, `DashboardDesktopTerminal.tsx` (charts wrapper class)  

## 8. Build

`npm run build` — **passed** (2025-11-30).

## 9. Browser verification

**Not completed** in this session (local dev server not available to MCP browser at verification time). PO should re-check 1440×900, three appearances, toolbar, and hero grid locally.

## 10. Protection

No shell, sidebar, global palettes, `native-ios/`, or backend changes.