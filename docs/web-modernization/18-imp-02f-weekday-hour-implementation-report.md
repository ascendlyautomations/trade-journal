# IMP-02F — Weekday & Hourly Performance (completion report)

**Status:** Implemented — pending PO review (not visually approved).  
**No commit / push / deploy.**

---

## 1. Root causes corrected

| Issue | Fix |
|--------|-----|
| Desktop hour hidden when ≤1 bucket | `hasHourActivity` = any \|P&L\| > $0.01; chart always renders with 24 hours |
| Weekend futures P&L dropped | 7-day heatmap via entry-based `DashboardTradingDayKey` semantics |
| Exit/created_at used for chart buckets | Dedicated `resolveChartEntryTimeSource` (entry only) in `lib/analytics/dashboardChartBuckets.ts` |
| Weekday behind TraxPro on desktop | Weekday block outside `isPro` gate in `DashboardDesktopTerminal` charts mosaic |
| Legacy SignedColumns (zero-height, no stats) | `DashboardWeekdayHeatmap` + `DashboardHourTimeline` |

---

## 2. Weekday aggregation

- `aggregateWeekdayHeatmap()` — Mon–Sun, net P&L, trade count, win rate (wins = P&L > 0.01).
- Futures day from entry + 6 PM ET rollover (`getTradingDayKey`).
- `weekdayHeatmap` + legacy `weekdayData` (Mon–Fri line series) from same source.

---

## 3. Hourly aggregation

- `aggregateHourHeatmap()` — 24 ET entry-hour buckets, single-hour portfolios supported.
- Peak / best / worst highlights when data allows.
- Trades without resolvable **entry** time excluded (not inferred from exit/created_at).

---

## 4. Native visual / functional parity (web)

- 7-day heatmap + 24-hour timeline aligned with iOS V1.1 semantics.
- Hover inspect tooltips (desktop): P&L, trades, win rate.
- Best/worst captions, inactive cell treatment, peak hour header.
- Tap/click → drilldown.

---

## 5. Desktop improvements

- Inline P&L under weekday cells (optional `showInlineValues`).
- Dedicated “Weekdays” and “Trading Hours” mosaic sections.
- Full axis labels on hour timeline.

---

## 6. Mobile web

- `MobileWebDashboardWeekdays` / `MobileWebDashboardHourTimeline` wrap shared components.
- Free tier: standalone weekday block when `!isPro`.
- Pro: hour timeline in one-scroll tabs.

---

## 7. Entitlements

- **Weekday:** Free + TraxPro (desktop mosaic + mobile).
- **Hour:** TraxPro only (`isPro` blocks unchanged).

---

## 8. Trade drilldown

- `writeDashboardChartDrilldown` → `/trades` with dashboard scope + calendar weekday or entry hour.
- Trades page applies scope filters + `tradeMatchesDashboardChartDrilldown`.
- Banner with “Clear chart filter”.
- No new backend contracts.

---

## 9. Shared components

| Path |
|------|
| `lib/analytics/dashboardChartBuckets.ts` |
| `app/components/dashboard/charts/DashboardWeekdayHeatmap.tsx` |
| `app/components/dashboard/charts/DashboardHourTimeline.tsx` |
| `app/components/dashboard/charts/DashboardChartBarInspectTooltip.tsx` |
| `app/components/dashboard/charts/dashboardChartVisualUtils.ts` |
| `lib/dashboardChartDrilldownStore.ts` |
| `lib/dashboardChartDrilldownFilter.ts` |

---

## 10. Tests & build

- `node --import tsx --test lib/analytics/dashboardChartBuckets.test.ts` — **8/8 pass**
- `npm run build` — **pass**

---

## 11. Browser verification

**Not performed** in this session (no authenticated trading dataset in automation). Guest `/dashboard` smoke not re-run for chart drilldown.

---

## 12. Numerical parity

- **Not RTV’d** against native iOS with production user data.
- Insight/weekday averages elsewhere still use `resolveDashboardTradeTimeSource` (unchanged per scope).

---

## 13. Files modified (principal)

`useDashboardAnalytics.ts`, `DashboardDesktopTerminal.tsx`, `DashboardCharts.tsx`, `DashboardMobileProTabs.tsx`, `DashboardStatsGrid.tsx`, `MobileWebDashboardWeekdays.tsx`, `MobileWebDashboardHourTimeline.tsx`, `dashboard/page.tsx`, `trades/page.tsx`, `landingMarketingDesktopTerminal.ts`, new `lib/analytics/*`, new `app/components/dashboard/charts/*`, docs.

---

## 14. Protected paths

No changes to native iOS, Supabase, flags, shell, palettes, billing, unrelated analytics math.

---

## 15. Blockers / decisions

- Drilldown uses client-side filter on authorized trade cache (same data as dashboard hook).
- Recharts `DashboardWeekdayChart` unchanged for legacy analytics routes; mosaic uses heatmap.
- **PO:** schedule iOS side-by-side RTV per [13-dashboard-analytics-parity-checklist.md](./13-dashboard-analytics-parity-checklist.md).