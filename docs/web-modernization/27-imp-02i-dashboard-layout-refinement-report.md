# IMP-02I — Dashboard Analytics Layout & Appearance Refinement

**Status:** Implementation complete — **stop for visual review** (no commit/push/deploy)  
**Date:** 2025-11-30

## Summary

Scoped Web V2 dashboard presentation updates: toolbar spacing and Light Mode control surfaces, hero equity fill, discipline card stretch, weekday heatmap geometry, native-weighted session donut, side-by-side session/hour and hold/symbol rows, typography bumps on chart captions, and mosaic card borders. No backend, native iOS, shell, or palette changes.

## Changes by requirement

| # | Requirement | Implementation |
|---|-------------|----------------|
| 1 | Toolbar spacing & Light surfaces | `dashboardV2Canvas.css`: `margin-top: 11px` on filter bar; light-scoped white toolbar controls with semantic borders |
| 2 | Equity curve fill | `DashboardEquityCurve`: V2 hero uses shared `HeroEquityPlot` (ResizeObserver) + 12px axis ticks; CSS flex-grow plot with `min-height: 12.5rem`, `overflow: hidden` |
| 3 | Scorecard / rules height | Discipline grid `grid-auto-rows: 1fr`; rules panel `h-full flex`; scorecard already `height: 100%` in V2 CSS |
| 4 | Weekday heatmap | `DashboardWeekdayHeatmap`: `grid-cols-7`, fixed cell min-heights, stronger inactive/active contrast, larger labels/captions |
| 5 | Session pie + hour side-by-side | `DashboardSessionV2MosaicBody` (trade-count pie + legend); mosaic merges session + hour in `tt-dash-2` |
| 6 | Hold + symbol side-by-side | Mosaic embeds `DashboardHoldTime` (full native stats/extremes) + `DashboardAnalytics` symbol table; removed duplicate symbol panel |
| 7 | Typography | Chart axis/caption classes → `var(--tt-font-caption)` / `var(--tt-font-body)` in heatmap, hour timeline, mosaic titles |
| 8 | Card outlines (Light) | Light-scoped white card surfaces on hero, mosaic panels, scorecard, rules |
| 9 | Responsive desktop grouping | Existing mosaic order preserved; `tt-dash-v2-equal-pair` stretch at `min-width: 900px` |
| 10 | Native parity | Session weighting unchanged (`useDashboardAnalytics` trade count); hold uses existing `computeHoldTimeStats` extremes |
| 11 | Verification | Lint clean on touched TSX; vitest `dashboardChartBuckets.test.ts` did not run (path alias resolution in sandbox) — run locally |

## Files touched

- `app/(app)/dashboard/dashboardV2Canvas.css`
- `app/(app)/dashboard/page.tsx`
- `app/components/dashboard/DashboardEquityCurve.tsx`
- `app/components/dashboard/DashboardDesktopTerminal.tsx`
- `app/components/dashboard/DashboardSessionChart.tsx`
- `app/components/dashboard/charts/DashboardWeekdayHeatmap.tsx`
- `app/components/dashboard/charts/DashboardHourTimeline.tsx`
- `app/components/dashboard/v2/DashboardV2ChartsMosaic.tsx`
- `app/components/dashboard/v2/DashboardV2HeroPerformance.tsx`
- `app/components/dashboard/v2/DashboardV2TradingRulesSection.tsx`
- `docs/web-modernization/21-web-v2-implementation-playbook.md` (IMP-02I lessons)

## Known gaps / follow-up (visual QA)

- Full authenticated pass: Dark, Light, TradeTraxs OG; collapsed/expanded sidebar; Free vs TraxPro.
- Confirm equity hero does not regress IMP-02D overflow at narrow hero widths.
- Session donut center label vs iOS typography — tune after PO review.
- Production `npm run build` not executed in agent environment (parallel Trades type errors may exist elsewhere).

## Protection

No changes to native iOS, Supabase, RPCs, feature flags, billing, global palettes, app shell, or Trades implementation files.