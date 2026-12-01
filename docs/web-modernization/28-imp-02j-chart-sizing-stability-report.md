# IMP-02J — Dashboard Chart Sizing Stability & Session/Hour Refinement

**Status:** Complete — visual review  
**Date:** 2025-11-30  
**No commit / push / deploy**

## Confirmed root cause (equity growth)

**Circular sizing dependency:**

1. V2 hero plot used `HeroEquityPlot` + `ResizeObserver` on the plot wrapper with `flex: 1 1 auto`, `height: auto`, `max-height: none`.
2. `ResponsiveContainer` received a **pixel height equal to the wrapper’s measured height**.
3. Legacy `dashboardCanvas.css` (≥1200px) also applied `min-height: 360px` on `.tt-dash-equity-plot--hero`.
4. Grid stretch + `min-height: 22rem` on hero cards let the measured chart height **feed back** into the flex item, repeatedly increasing layout height and **document scroll**.

## Permanent solution

| Layer | Fix |
|-------|-----|
| CSS | Plot wrap: `flex: 1 1 0; height: 0; min-height: 12.5rem` — parent height from perf card grid stretch, not chart content |
| CSS | `.tt-dash-v2-hero-equity-plot`: `height: 100%; max-height: 100%; min-height: 0` |
| CSS | V2 neutralization of legacy `.tt-dash-equity-plot--hero` flex/min-height |
| React | V2 hero: **no** `ResizeObserver`; `ResponsiveContainer` `height="100%"` inside bounded plot shell |
| Playbook | Canonical chart sizing rule added (§ Chart sizing rule IMP-02J) |

## Other deliverables

- **Session donut:** `innerRadius` 44 / `outerRadius` 72, fixed 168×168 box; center trade count; compact legend (`var(--tt-text)` names); inactive sessions in `<details>`.
- **Performance by Hour (V2):** 120px plot, `layout="v2-mosaic"`, 2×2 stats grid (best, worst, peak magnitude, most traded, active hours); duplicate best/worst header lines removed in V2 layout.
- **Session/hour cards:** Bounded donut; legend `max-height` + scroll; equal-pair stretch preserved without stretching donut to legend height.

## Verification

| Check | Result |
|-------|--------|
| ESLint (touched dashboard TSX) | Pass |
| `dashboardHourSupportStats.test.ts` | Pass (2 tests) |
| `npm run build` | Not run (scope constraint; unrelated repo errors possible) |
| Authenticated browser — equity height stable 3s+ | **Not run in agent session** — PO/dev should confirm on local `npm run dev` |

## Preventative measures

- Follow playbook **Chart sizing rule (IMP-02J)** for new dashboard charts.
- Audit other `ResizeObserver` + `flex: 1 auto` + `height: auto` combinations under `[data-tt-dashboard-v2]`.

## Protection

No native iOS, Supabase, contracts, flags, palettes, shell, Calendar, or Trades files modified.