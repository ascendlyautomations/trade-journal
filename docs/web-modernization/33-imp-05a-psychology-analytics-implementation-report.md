# IMP-05A — Psychology Analytics Web V2 — Implementation Report

**Date:** 2025-11-30  
**Status:** Implemented — **verification pending (PO visual review)**  
**Route:** `/psychology/analytics`

---

## 1. Native functionality inventory

Source: iOS V1.1 `Features/PsychologyAnalytics/` (inventory in agent preflight).

| Area | Native behavior |
|------|-----------------|
| Scope | Account + time period (custom range sheet); independent persistence |
| Overview | Count tiles, scope trade metrics (6), matched-day check-in trends |
| Insights | Up to 3 ranked comparison cards (≥8 trades/side) |
| Behavioral patterns | Tag/streak insight cards |
| Advanced | Collapsible sections; per-group rows (≥5 trades, win rate + avg P&L pills) |
| Recommendations | Deterministic coach summary (`recommendationsOnly`) |
| Coach | Toolbar entry; analytics page does not run AI |
| Gating | TraxPro; Free preview sample (not wired on web in Pass 1) |
| Empty / gap | Route empty/error; no-insight copy; unlock progress (5 days + 5 trades) |

No chart views on native — metric grids and comparison cards only.

---

## 2. Existing web gaps (pre–IMP-05A)

| Gap | Severity |
|-----|----------|
| `max-w-2xl` mobile-narrow column on desktop | Layout |
| Legacy glass (`border-white/10`, `bg-white/5`, `text-blue-200` H1) | Appearance |
| `TradeFilterBar` without V2 filter-mode contract audit | Toolbar risk |
| Missing **sleep quality** in check-in trends | Parity |
| Duplicate page title (shell top bar + H1) | UX |
| No desktop pairing of insights / behavioral / overview | Layout |

Web report engine, scope prefs, and section IDs already matched native pipeline.

---

## 3. Functionality parity achieved (Pass 1)

- All native sections retained: overview, insights, behavioral patterns, advanced, recommendations, coach entry, unlock progress, deep-link `?section=`, check-in history link.
- **Sleep quality** trend added to overview (legacy path included).
- Scope: `filterTradesForPsychologyScope` + `psychologyAnalyticsScopePrefs` unchanged.
- TraxPro gate via `PsychologyProGate` unchanged (no Free sample preview — P2-PSY-001).

---

## 4. Additional desktop improvements

- Full `max-w-[1600px]` workspace with semantic cards.
- Side-by-side scope metrics and check-in trends (`960px+`).
- Insights and behavioral patterns in two columns when both present (`960px+`).
- Advanced sections in two-column grid (`1100px+`).
- Centered compact scope toolbar with scope label.
- Coach CTA in page actions (desktop); mobile full-width in stack.

---

## 5. New desktop layout

```
[TradingPreferenceDiscovery]
[unlock progress ················· Open Psychology Coach]
[Scope toolbar + count tiles]
[Scope metrics card | Check-in trends card]
[Insights | Behavioral patterns]  (when both)
[Recommendations]
[Advanced analytics — collapsible 2-col grid]
```

---

## 6. Mobile presentation

- Native section order preserved via `max-md:order-*` on detail stack.
- Toolbar wraps; count tiles stay 3-column; overview stacks vertically.
- Coach button full-width in detail; scope toolbar full-width.

---

## 7. Analytics and scope verification

| Check | Method | Result |
|-------|--------|--------|
| Report builder | Source — `buildPsychologyAnalyticsReport` reused | Pass (no change) |
| Scope trade metrics | Source — `computeScopePsychologyTradeMetrics` | Pass |
| Behavioral patterns | Source — `buildBehavioralPatternInsights` | Pass |
| Account picker filter mode | Unit test `psychologyScopeAccountPickerProps.test.ts` | Pass (run below) |
| Dashboard handoff `?section=` | Source — `focusPsychologySection` | Pass |

**Not RTV’d:** numeric comparison thresholds vs iOS (P3-PSY-001).

---

## 8. Reused components

| Component / helper | Role |
|-------------------|------|
| `usePsychologyAnalyticsScopeHydration` | Page data |
| `hydratePsychologySession` / `psychologySessionStore` | Session |
| `DashboardTimeframePicker` | Custom time scope |
| `TradeAccountPicker` + `psychologyScopeAccountPickerProps` | Account scope |
| `CustomSelect` | Mode filter |
| `PsychologyAnalyticsDetail` (variant v2) | Layout |
| `TradingPreferenceDiscovery` | Onboarding slot |

---

## 9. Appearance corrections

- `[data-tt-psychology-v2]` + `psychologyV2Canvas.css`
- Light Mode white cards, `var(--tt-border)`, muted text tokens
- Legacy utility neutralization under scope (`.text-white`, `.bg-white/5`, etc.)
- Portaled menus: `body:has([data-tt-psychology-v2]) .tt-psych-v2-portaled-menu`

---

## 10. Tests and build results

| Layer | Command | Result |
|-------|---------|--------|
| Unit — account picker props | `node --experimental-strip-types --test lib/psychology/psychologyScopeAccountPickerProps.test.ts` | **Pass** |
| Unit — psychology reports | direct `node --test` (no path alias) | **Not run** — use project test harness; isolated run failed on `@/lib` resolve |
| Production build | `npm run build` | **Fail (unrelated)** — `ScorecardDisciplineBreakdown.tsx` missing `ScorecardInsight` export (pre-existing; not IMP-05A) |
| Psychology TS | `PsychologyAnalyticsV2ScopeToolbar` after `TradeAccountOption[]` fix | Compiles in Turbopack pass |
| ESLint | touched TSX via `ReadLints` | **Pass** |

---

## 11. Authenticated browser verification

**Not performed** in this session (no automated browser credentials in agent context). PO should verify:

- All sections visible with TraxPro data
- Account / mode / timeframe filters and scope label
- `?section=` scroll + advanced expand
- Light / Dark / OG
- Sidebar expanded / collapsed
- Desktop, tablet, mobile widths

---

## 12. Remaining limitations

| ID | Description |
|----|-------------|
| P2-PSY-001 | Free user sample preview (iOS `PsychologyAnalyticsFreePreviewView`) |
| P2-PSY-002 | Toolbar brain icon vs text coach button |
| P3-PSY-001 | Numeric RTV for comparisons |
| P3-PSY-002 | Journal trades RPC fallback data completeness |
| — | Psychology **coach** route still legacy `tt-psych-experience` (out of IMP-05A scope) |

---

## 13. Lessons learned

1. Psychology page had no charts — chart sizing playbook items were N/A but card-bounded layout still required explicit grid breakpoints.
2. Sleep quality was a silent parity gap in overview trends despite data already in `buildCheckInSummary`.
3. Reusing `DashboardTimeframePicker` avoided a third custom time UI.
4. `psychologyScopeAccountPickerProps` prevented IMP-04B-style account picker failures.

---

## 14. Protected-path confirmation

No changes to: iOS, Supabase, feature flags, shell sidebar/header, global appearance palettes, unrelated dashboard/trades/calendar/scorecard pages, or shared backend contracts.

**Files touched (primary):**

- `app/(app)/psychology/analytics/page.tsx`
- `app/components/psychology/psychologyV2Canvas.css`
- `app/components/psychology/PsychologyAnalyticsV2ScopeToolbar.tsx`
- `app/components/psychology/PsychologyAnalyticsDetail.tsx`
- `app/components/psychology/PsychologyAnalyticsOverview.tsx`
- `app/components/psychology/PsychologyAnalyticsMetricsRow.tsx`
- `app/components/psychology/PsychologyProGate.tsx`
- `app/components/psychology/PsychologyCoachEntryLink.tsx`
- `app/components/psychology/PsychologySummarySection.tsx`
- `lib/psychology/psychologyScopeAccountPickerProps.ts` (+ test)
- `docs/web-modernization/21-web-v2-implementation-playbook.md`
- `docs/web-modernization/09-implementation-progress.md`
- `docs/web-modernization/22-web-v2-refinement-backlog.md`