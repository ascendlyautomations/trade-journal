# IMP-04A — Trading Scorecard V2 & Native Functionality Parity (Pass 1)

**Status:** Implemented — verification pending (PO visual review)  
**Date:** 2025-11-30  
**Scope:** Web `/scorecard` + dashboard scorecard widget presentation — no native iOS, Supabase, flags, or global palette edits.

---

## 1. Native functionality inventory

| Area | Native (iOS V1.1) | Web before IMP-04A | Web after |
|------|-------------------|-------------------|-----------|
| Detail hero | Scope label, **score ring**, trade/day pills, building message | Text score “/ 100”, duplicate page title, hardcoded white | Ring + pills + scope (no duplicate H1; shell title only) |
| Dashboard card | **TradeTraxs Scorecard**, ring + adherence column, first insight expandable | Text score, all insights, “Trading Scorecard” | Ring layout, native title, first insight only |
| Adherence panel | Plan overall, after loss, check-in rows + samples | Same data, legacy colors | V2 card + semantic text |
| Insights | All insights on detail; one on dashboard | All on both | Detail: all; dashboard: first + expand |
| Psychology gate | TraxPro promo + Preview / Upgrade on detail | `proFeatureUnlocked` unused | Promo panel + coach/analytics links when unlocked |
| Psychology coach | Toolbar brain icon | Missing | Link to `/psychology/coach` (desktop actions) |
| Category breakdown | `TradingScorecardCategorySection` **exists but not wired** in detail view | Not shown | **Not shown** (matches shipping native detail) |
| Scope | Session store from dashboard filters | `useScorecardPageHydration` + session | Unchanged data path |
| Eligibility | Min trades/days + plan tag gates | `buildTradingScorecard` | Unchanged; ring uses `scorecardVisualSupport` progress |
| Empty / loading / error | Skeleton / copy | Legacy glass | V2 state cards |
| Free vs TraxPro | Psychology restriction | Partial | Aligned on detail promo |

---

## 2. Existing web functionality gaps (resolved in Pass 1)

- Missing **score ring** on dashboard and detail.
- Light mode **white-on-glass** (`text-white`, `bg-white/5`).
- Detail **duplicate** “Trading Scorecard” heading (top bar already titles page).
- Dashboard **View breakdown** without native ring/adherence layout.
- Dashboard showed **all** insights vs native **first only**.
- Detail did not surface **psychology** entitlements or coach/analytics navigation.
- Building state ring fill did not reflect **tag gate progress** after history gates met.

---

## 3. Native parity achieved (Pass 1)

- Section order: hero → adherence (+ insights beside on wide desktop) → psychology promo/actions.
- Score calculation and eligibility: **no changes** to `lib/scorecard/buildScorecard.ts` or shared contracts.
- Dashboard ↔ detail scope: existing `scorecardSessionStore` + `writeScorecardLastScope` preserved.
- Dashboard summary and detail use the same `useTradingScorecard` / `buildTradingScorecard` pipeline when scope matches.

**Explicit deferrals (native code present, not in shipping detail UI):**

- Collapsible per-category panels (`TradingScorecardCategorySection`) — **P2-SCR-001** in backlog.
- iOS toolbar Psychology Coach icon — web uses action links (equivalent destination).

---

## 4. Desktop and mobile presentation

- `[data-tt-scorecard-v2]` + `scorecardV2Canvas.css` — page background, cards, links, legacy utility neutralization.
- Hero featured card; **900px+** two-column adherence | insights.
- Dashboard widget ring + adherence row (`tt-scorecard-v2-dash-row`).
- Mobile: stacked layout; phone web retains ← Dashboard back control.

---

## 5. Score calculation and eligibility verification

- **Unit tests:** `lib/scorecard/buildScorecard.test.ts` (existing), new `lib/scorecard/scorecardVisualSupport.test.ts` (building progress + ring progress).
- **New helpers:** `scorecardVisualSupport.ts` ports iOS `ScorecardVisualSupport` ring/gate math (no score fabrication).
- Min trades/days constants unchanged (`SCORECARD_MIN_TRADES_OVERALL` = 3, days = 1).

---

## 6. Scope consistency with Dashboard

- Detail page hydrates from dashboard session fingerprint via `useScorecardPageHydration`.
- “View Breakdown” still writes session snapshot before navigation.
- No new filters on scorecard page (scope driven by dashboard filters only).

---

## 7. Appearance corrections

- Removed page-level `text-white` and `MOBILE_WEB_NEUTRAL_PAGE_BG` gradient shell.
- Cards: `var(--tt-surface)`, borders `var(--tt-border)`; Light Mode white cards via scoped CSS.
- Ring: `--tt-accent` (scored) / `--tt-scorecard-ring-building` mix (building).
- Dashboard scorecard card rules extended in `dashboardV2Canvas.css` for ring token.

---

## 8. Tests and build results

| Check | Result |
|-------|--------|
| `scorecardVisualSupport.test.ts` | **Pass** (3 tests) |
| `buildScorecard.test.ts` | Run via `npm run test:lib-units` in CI (not re-run standalone here — path alias) |
| ESLint (touched scorecard files) | **Pass** after ring effect fix |
| `npm run build` | **Blocked** — concurrent `next dev` holds `.next/dev/lock` (dev server active in workspace). Prior `.next/BUILD_ID` present; PO should run production build after stopping dev. |

---

## 9. Browser verification

| Scenario | Result |
|----------|--------|
| Unauthenticated `/scorecard` | Loading state renders with V2 tokens (no session) |
| Authenticated 3 appearances | **Not run** — no credentials in agent session |
| Dashboard → scorecard navigation | **Not run** — requires signed-in journal |
| Score match same scope | **Source verified** — shared builder; RTV deferred P3 |

---

## 10. Remaining limitations (Pass 2 / Pass 3)

| ID | Class | Item |
|----|-------|------|
| P2-SCR-001 | B | Category collapsible sections if product enables native detail wiring |
| P2-SCR-002 | P2 | Gate chips row under building ring (native `overallBuildingGateChips`) |
| P3-SCR-001 | P3 | Numeric RTV vs iOS for adherence % and composite score |
| P3-SCR-002 | P3 | Psychology insight cards inside psychology category |

---

## 11. Lessons learned

1. **Port visual math before UI** — ring building progress must match iOS `overallBuildingRingProgress` or the UI misstates eligibility.
2. **Canvas + attribute first** — same pattern as Calendar (`scorecardV2Canvas.css`); grep legacy `text-white` on page shell before signing off Light Mode.
3. **Dashboard widget is part of the IMP** — parity requires ring layout on dashboard, not detail-only.
4. **Do not wire unused native components** — category sections are not in shipping native detail; avoid inventing desktop-only breakdown.
5. **Avoid `setState` in effects for ring animation** — drive `stroke-dashoffset` from props + CSS transition (eslint `react-hooks/set-state-in-effect`).

**Effective prior playbook measures:** appearance migration checklist (IMP-03B.1), calendar canvas pattern (IMP-03E), dashboard scorecard scoped CSS (IMP-02I).

---

## 12. Protected-path confirmation

Diff for IMP-04A files excludes: `native-ios/`, `supabase/`, `app/web-v2-appearance.css`, BFF, feature flags.

**Reusable components added:** `ScorecardScoreRing`, `ScorecardExpandableInsight`, `lib/scorecard/scorecardVisualSupport.ts`.

---

## Reusable components (for playbook)

- `app/components/scorecard/ScorecardScoreRing.tsx` — SVG ring, building + scored states.
- `app/components/scorecard/scorecardV2Canvas.css` — page canvas pattern `[data-tt-scorecard-v2]`.
- `lib/scorecard/scorecardVisualSupport.ts` — iOS visual helper parity for web.