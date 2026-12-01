# IMP-02G — Dashboard final Pass 1 audit

**Date:** 2025-11-30  
**Type:** Read-only audit (no application code changes in IMP-02G)  
**Native reference:** iOS `DashboardHomeView.swift`, `DashboardChartsSection.swift`, `DashboardViewModel.swift`, chart subviews  
**Web reference:** `app/(app)/dashboard/page.tsx`, `useDashboardAnalytics.ts`, `app/components/dashboard/v2/*`, `DashboardCharts.tsx`, `DashboardDesktopTerminal.tsx`

**PO signal (2025-11-30):** Weekday and hourly performance data now displays; dashboard substantially improved; minor layout/visual acceptable for Pass 1.

---

## A. Pass 1 completion assessment

| Criterion | Assessment |
|-----------|------------|
| Layout substantially improved | **Yes** — V2 cockpit (IMP-02B/D), overlap fixes documented |
| Essential functionality | **Mostly yes** — PO confirmed weekday/hour data; rules + guardrails on dashboard (IMP-02B) |
| Native feature parity | **Partial** — core sections present; **browse/drilldown** largely absent outside weekday/hour; numeric parity unverified |
| Known A blockers | **None confirmed from source** without authenticated RTV |
| Ready to leave Pass 1? | **Yes — recommend proceed to IMP-03 (Trades)** after PO acknowledges B items (mobile hour drilldown, chart browse gaps) |

**Distinction:** PO confirmation covers **visibility of weekday/hour data**, not independent agent verification of layout, drilldown, or numbers.

---

## B. Parity summary (current state vs iOS V1.1)

### Dashboard controls

| Control | Web V2 | iOS | Notes |
|---------|--------|-----|-------|
| Account + copy selection | ✓ `DashboardV2FilterBar` / mobile filters | ✓ | IMP-02D fixed overlap (desktop) |
| Account mode / visibility | ✓ | ✓ sheet | Different UX (inline vs sheet) — OK |
| Date range / custom | ✓ | ✓ | |
| Reports shortcut | Partial (refs / nav) | ✓ filter bar | FIND-02G-011 |
| Payouts / withdrawals | Nav / cards | ✓ filter bar icon | |
| Chart preferences / gear | ✓ `DashboardGearSettings` | Equity drawdown gear | Web-only density |
| Performance share | ✓ | Visibility in scope | Web-explicit |
| Calendar / activity | Shell + header | Toolbar | Match intent |
| Pull to refresh | ✓ | ✓ | |

### Primary analytics & KPIs

| Area | Match | Risk |
|------|-------|------|
| Net P&L / hero semantics | ✓ presentation | Account value path complex — P3 RTV |
| Equity curve | ✓ | Overlay RPC parity — P3 |
| WR, PF, expectancy, avg target R:R | ✓ displayed | Client hook vs V3 — P3 |
| Performance grid (avg win/loss, best, DD, payouts) | ✓ | Web adds streak/consistency — improvement |
| Trade counts / period days | ✓ | |

### Scorecard & rules

| Area | Match |
|------|-------|
| Trading scorecard | ✓ `DashboardTradingScorecard` |
| Trading rules on dashboard | ✓ `DashboardV2TradingRulesSection` (gap closed vs IMP-02A) |
| Insufficient data / unconfigured | ✓ patterns present |
| Pro gating rules presentation | ✓ aligned with `useProGate` |
| Drilldown to rules analytics | Verify on click — not fully traced in audit |

### Charts (native order reference)

**Free:** Win/Loss → Sessions → Weekdays → Long/Short → Symbols  
**Pro adds:** Hours → Hold → (reorder interleave) → RR → Setup → Drawdown

| Chart | Data on web | Viz vs iOS | Drilldown | Entitlement |
|-------|-------------|------------|-----------|-------------|
| Win/Loss | ✓ | Ring/bars — similar | ✗ native browse | All |
| Sessions | ✓ | Bars/pie | ✗ | All |
| Weekdays | ✓ heatmap | **Aligned IMP-02F** | ✓ desktop + free mobile | Free + Pro |
| Long/Short | ✓ | Comparison/donut | ✗ | All |
| Symbols | ✓ ranked bars | Similar | ✗ | When rows exist |
| Trading Hours | ✓ timeline | **Aligned IMP-02F** | ✓ desktop; **✗ Pro mobile** | Pro |
| Hold time | ✓ histogram | Similar | ✗ | Pro |
| R:R targeting | ✓ panel | Similar | N/A | Pro |
| Setup performance | ✓ highlights | Similar | ✗ | Pro when data |
| Drawdown underwater | ✓ | Similar | N/A | Pro |

### Psychology & insights

| Area | Match |
|------|-------|
| Psychology guardrails | ✓ `DashboardV2PsychologyGuardrails` |
| Trading insights | ✓ `DashboardInsights` — **flatter** than iOS collapsible groups |
| Psychology insights | ✓ Pro slot |
| Premium preview / upsell | ✓ |

### Additional

| Area | Notes |
|------|-------|
| Recent trades | ✓ `DashboardRecentTrades` / lower section |
| Getting started / check-in / broker | ✓ |
| Founding / Pro for life | Web-only preserved |
| `DashboardDesktopLower` | Web-only depth |

---

## C. IMP-02F regression review

| Check | Status | Evidence |
|-------|--------|----------|
| 7 weekday buckets | ✓ | `aggregateWeekdayHeatmap` |
| 24 hour buckets | ✓ | `aggregateHourHeatmap` |
| Entry-time only for charts | ✓ | `resolveChartEntryTimeSource` |
| America/New_York + 6 PM rollover | ✓ | tests in `dashboardChartBuckets.test.ts` |
| Single-hour activity | ✓ | `hasHourActivity` |
| Free weekday | ✓ | mosaic + `!isPro` mobile block |
| Pro hour | ✓ | `showHourTimeline` / mosaic gating |
| Drilldown scope seed | ✓ | `handleChartDrilldown` writes full scope |
| Session storage boundary | ✓ | `sessionStorage` — tab-scoped |
| Consume on trades mount | ✓ | `consumeDashboardChartDrilldown()` once |
| Clear filter control | ✓ | banner + `clearDashboardChartDrilldown` |
| Legacy weekday line (`weekdayData`) | Still computed | Used for legacy paths; mosaic uses heatmap |
| Insight aggregates timestamp | Unchanged | `resolveDashboardTradeTimeSource` — intentional split |

**Drilldown leak risks:**

| Risk | Severity | Notes |
|------|----------|-------|
| Navigate to `/trades` without drilldown | Low | Seed only set on chart click |
| Stale seed on second visit | Low | Consumed on first mount |
| User changes trades filters while bucket banner active | **Medium** | Scope not re-synced — FIND-02G-009 |
| Cross-tab | Low | sessionStorage per tab |
| Account change on dashboard then old seed | Low | New click overwrites seed |

---

## D. Visual / responsive audit (source-level)

| Topic | Finding |
|-------|---------|
| Toolbar | IMP-02D fix documented; **authenticated RTV not repeated in IMP-02G** |
| Chart overflow | Heatmap/timeline bounded; equity hero bounded in V2 |
| Legacy surfaces | Mosaic `Panel` still uses hardcoded white/10 — FIND-02G-010 (P2) |
| Tooltip clipping | Chart tooltips use dedicated component; not browser-verified |
| Content width | Mosaic `hidden md:block`; mobile uses `DashboardCharts` |
| Sidebar | Shell unchanged; content ≈ viewport − sidebar per IMP-02A |

**Browser:** Dev server available; **no authenticated session** in IMP-02G agent run — no rendered verification claimed.

---

## E. Classified findings

### A — Blocking Pass 1

_None identified from source inspection alone._ Numeric incorrectness **possible** but unproven without RTV (tracked as D).

### B — Meaningful improvement opportunity

**FIND-02G-007 — Mobile Pro hour chart lacks drilldown**  
- **Description:** `DashboardMobileProTabs` renders `MobileWebDashboardHourTimeline` without `onSelectBar`; weekday slot receives drilldown via `DashboardCharts`.  
- **Evidence:** `DashboardMobileProTabs.tsx` L156; compare `DashboardCharts.tsx` L156–164.  
- **Files:** `DashboardMobileProTabs.tsx`, `page.tsx` (wire handler).  
- **Resolution:** Pass `onSelectBar` from `onChartDrilldown` like weekdays.  
- **Defer?** **Recommend before or early IMP-03** — small diff; Pro mobile parity gap.  
- **Verify:** Tap hour on mobile → trades list filtered to hour.

**FIND-02G-008 — Most charts lack native browse/drilldown**  
- **Description:** iOS `DashboardChartsSection` wires `onBrowseWins`, `onBrowseSession`, `onBrowseSymbol`, etc.; web has no equivalent except weekday/hour IMP-02F.  
- **Evidence:** `DashboardChartsSection.swift` vs web chart components (no browse props).  
- **Resolution:** Reuse trades filter patterns / session bucket filters per chart.  
- **Defer?** **Defer to Trades IMP or dashboard P1 follow-up** — large surface; not blocking Pass 1 per PO direction.  
- **Verify:** Per-chart trade list reconciliation.

**FIND-02G-009 — Chart drilldown scope drift on Trades page**  
- **Description:** After drilldown, changing account or date on Trades does not clear `chartDrilldown` state; bucket filter still applied.  
- **Evidence:** `trades/page.tsx` — seed applied once in `useEffect`; banner clear only removes bucket, not scope realignment.  
- **Resolution:** Clear bucket on scope change or show warning.  
- **Defer?** Early Trades work — **recommended**.  
- **Verify:** Change account after drilldown → list matches expectation.

**FIND-02G-011 — Filter bar shortcuts vs iOS**  
- **Description:** Reports/payouts not co-located with V2 filter bar icons.  
- **Classification:** B (workflow) — **Defer Pass 2** unless PO prioritizes.

**FIND-02G-012 — Insights hierarchy**  
- **Description:** Less structured collapsible groups than iOS.  
- **Defer:** Pass 2.

### C — Pass 2 visual refinement

**FIND-02G-010** — Legacy mosaic `Panel` colors (`DashboardDesktopTerminal.tsx`).  
**FIND-02G-013** — Chart heights, mosaic spacing (PO accepted deferral).  
**FIND-02G-014** — Scorecard/rules column balance.  
**FIND-02G-015** — Mobile V2 filter presentation.

### D — Pass 3 data / performance / release

**FIND-02G-001** — Client `useDashboardAnalytics` vs iOS V3 `DashboardChartMetrics` — numeric RTV.  
**FIND-02G-002** — `dashboard` / GRDB flags off on web (`lib/backendV2/flags.ts`).  
**FIND-02G-003** — Authenticated browser matrix never completed for IMP-01/02.  
**FIND-02G-004** — iOS side-by-side bucket comparison for IMP-02F.

---

## F. Reusable components (inventory)

### Ready for reuse (Trades, Calendar, analytics pages)

| Asset | Path |
|-------|------|
| V2 semantic styles | `app/components/dashboard/v2/dashboardV2Styles.ts`, `dashboardV2Canvas.css` |
| Financial heatmap | `app/components/dashboard/charts/DashboardWeekdayHeatmap.tsx` |
| Hour timeline | `app/components/dashboard/charts/DashboardHourTimeline.tsx` |
| Chart inspect tooltip | `app/components/dashboard/charts/DashboardChartBarInspectTooltip.tsx` |
| P/L intensity utils | `app/components/dashboard/charts/dashboardChartVisualUtils.ts` |
| Chart bucket aggregation | `lib/analytics/dashboardChartBuckets.ts` |
| Drilldown store + filter | `lib/dashboardChartDrilldownStore.ts`, `lib/dashboardChartDrilldownFilter.ts` |
| Filter bar v2 layout | `DashboardV2FilterBar.tsx`, `TradeAccountPicker` `filterLayout="v2"` |

### Refine before broad reuse

| Asset | Reason |
|-------|--------|
| `DashboardDesktopTerminal` `Panel` | Hardcoded legacy surfaces |
| `ChartWhenSized` patterns | Document when fixed vs flex height |

### Keep dashboard-local

| Asset | Reason |
|-------|--------|
| `DashboardV2HeroPerformance` | Dashboard-specific hero semantics |
| `DashboardV2ChartsMosaic` | Page-specific section ordering |
| `DashboardMobileProTabs` | Dashboard tab choreography |

### Anti-patterns

- Desktop-only chart widgets diverging from mobile (caused IMP-02E failure).
- Reusing `resolveDashboardTradeTimeSource` for charts needing entry-only semantics.
- Relying on guest `/dashboard` for toolbar verification.

---

## G. Recommended immediate work before IMP-03

| Priority | Item | Effort |
|----------|------|--------|
| 1 | FIND-02G-007 mobile hour drilldown | Small |
| 2 | FIND-02G-009 scope drift on trades | Small |
| 3 | PO spot-check: desktop drilldown weekday/hour + free/pro gates | Manual |
| Optional | BEGIN IMP-03 preflight using [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md) | — |

If PO declines immediate fixes, **still acceptable** to start IMP-03 with backlog P1-DASH-001/003.

---

## H. Protection (IMP-02G)

No `app/`, `lib/`, `native-ios/`, or Supabase changes in IMP-02G. Documentation only.

---

## I. Verification limitations

- No authenticated browser session for IMP-02G.
- No native iOS runtime comparison.
- Git commit mapping for IMP-02B–F not verified.
- IMP-02C report existence inferred from filename only (not fully re-audited).