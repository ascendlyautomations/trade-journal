# Dashboard modernization — implementation retrospective

**Scope:** IMP-02A through IMP-02F (+ layout iterations IMP-02B/02C/02D)  
**Evidence:** Repository source (2025-11-30), modernization docs 12–18, agent session reports. **Git history** on `web-modernization` does not reliably map 1:1 to IMP docs (many changes may be uncommitted) — timeline below is **verified from docs + code**, not from commit archaeology.

---

## Timeline (verified vs inferred)

| Phase | Status | Evidence |
|-------|--------|----------|
| IMP-02A preflight | Complete | `12-imp-02a-dashboard-preflight.md` |
| IMP-02B V2 cockpit | Implemented | `14-imp-02b-dashboard-implementation-report.md`, `app/components/dashboard/v2/*` |
| IMP-02C visual correction | Report only in repo | `15-imp-02c-dashboard-visual-correction-report.md` (not fully re-read in IMP-02G; **inferred** iteration between 02B and 02D) |
| IMP-02D layout stabilization | Implemented | `16-imp-02d-dashboard-layout-stabilization-report.md` |
| IMP-02E weekday/hour investigation | Complete | `17-imp-02e-weekday-hour-investigation.md` |
| IMP-02F weekday/hour parity | Implemented | `18-imp-02f-weekday-hour-implementation-report.md` |

---

## Issue history

### Toolbar overlap

| Field | Detail |
|-------|--------|
| Symptom | Account picker painted over mode select and date range on V2 filter bar |
| Root cause | **Confirmed:** `TradeAccountPicker` dashboard width (~23rem) exceeded flex slot (~11.5rem) in `DashboardV2FilterBar` (IMP-02D) |
| Why missed earlier | IMP-02B layout designed before measuring picker intrinsic width; authenticated toolbar not browser-tested in agent sessions |
| Resolution | `filterLayout="v2"`, semantic toolbar slots in `dashboardV2Canvas.css` |
| Prevention | Stage 2 playbook: size **each** toolbar child against slot; authenticated RTV at 1180–1200px content width |
| Verification | Authenticated screenshot: no bbox intersection on account/mode/date row |

### Equity overflow into scorecard

| Field | Detail |
|-------|--------|
| Symptom | Equity plot grew past hero card, overlapped scorecard row |
| Root cause | **Confirmed:** Legacy `dashboardCanvas.css` `min-height: 360px` + `flex: 1 1 auto` on hero plot combined with ResizeObserver fill (IMP-02D) |
| Why missed earlier | Global canvas rules not scoped to V2 attribute during first V2 hero wiring |
| Resolution | `v2HeroEmbed` fixed height (~200px), neutralize legacy flex under `[data-tt-dashboard-v2]` |
| Prevention | Layout checklist: trace **all** global selectors affecting chart containers |
| Verification | Hero + perf cards equal height; no vertical overlap |

### Mismatched card heights / whitespace

| Field | Detail |
|-------|--------|
| Symptom | Uneven hero column, excessive chart whitespace |
| Root cause | **Partially confirmed:** stretch grid without bounded equity height; `SignedColumns` fixed `h-36` (IMP-02D/02F) |
| Resolution | IMP-02D stretch + IMP-02F heatmap/timeline intrinsic heights |
| Prevention | Define max chart band height per mosaic tile |
| Verification | PO accepted “substantially improved”; pixel polish → Pass 2 |

### Legacy gray surfaces

| Field | Detail |
|-------|--------|
| Symptom | `#0f172a`, `bg-white/5` scorecard glass inconsistent with V2 |
| Root cause | **Confirmed:** reused Web V1 class strings in filter triggers and scorecard |
| Resolution | V2-scoped overrides in `dashboardV2Canvas.css` |
| Prevention | Lint/grep for hex backgrounds in touched dashboard files |
| Verification | Three appearances on scorecard + toolbar |

### Duplicate analytics

| Field | Detail |
|-------|--------|
| Symptom | Symbol block in mosaic + `DashboardAnalytics` dynamic import |
| Root cause | **Inferred:** incremental port — mosaic reused terminal + symbol section |
| Resolution | Not fully consolidated; acceptable for Pass 1 |
| Prevention | Preflight: one presenter per native chart block |

### CSS compilation failure

| Field | Detail |
|-------|--------|
| Symptom | **Not verified in available docs** — no dedicated report located |
| Root cause | Unknown / not verified |
| Resolution | Unknown |
| Prevention | `npm run build` after every CSS-heavy IMP |

### Missing weekday/hour data

| Field | Detail |
|-------|--------|
| Symptom | Zero-height desktop columns; empty/missing buckets |
| Root cause | **Confirmed (IMP-02E):** `SignedColumns` desktop path; weekday gated behind Pro; weekend P&L dropped; exit/created_at bucketing |
| Why missed earlier | Title-level parity assumed; desktop used different viz than mobile |
| Resolution | IMP-02F `dashboardChartBuckets.ts`, heatmap + timeline |
| Prevention | Component-level preflight: desktop **and** mobile code paths |
| Verification | PO confirmed data displaying (2025-11-30); iOS RTV still pending |

### Incorrect hourly activity gating

| Field | Detail |
|-------|--------|
| Symptom | Hour chart hidden when only one hour active |
| Root cause | **Confirmed:** distinct-hour count gate on web desktop (IMP-02E) |
| Resolution | `hasHourActivity` any \|P&L\| > 0.01; 24 buckets always rendered |
| Prevention | Copy native gate logic verbatim from SwiftUI conditionals |
| Verification | Unit tests + single-hour fixture in `dashboardChartBuckets.test.ts` |

### Incorrect weekday entitlement gating

| Field | Detail |
|-------|--------|
| Symptom | Weekday behind TraxPro on desktop mosaic |
| Root cause | **Confirmed:** `isPro` wrapper in `DashboardDesktopTerminal` (IMP-02E) |
| Resolution | Weekday block moved outside Pro gate |
| Prevention | Entitlement row in parity matrix per chart |
| Verification | Free account desktop mosaic shows Weekdays |

### Simplified desktop chart visualizations

| Field | Detail |
|-------|--------|
| Symptom | Signed bar columns vs iOS heatmap/timeline |
| Root cause | Legacy desktop terminal reuse |
| Resolution | Shared `DashboardWeekdayHeatmap`, `DashboardHourTimeline` |
| Prevention | Single authoritative chart primitive for all breakpoints |

### Missing inspection and drilldown

| Field | Detail |
|-------|--------|
| Symptom | No hover stats; no navigation to trades |
| Root cause | Desktop columns not wired; iOS browse handlers not ported for most charts |
| Resolution | IMP-02F drilldown for weekday/hour; tooltips added |
| Gap | Most other charts still lack browse (see audit FIND-02G-008) |

### Build without authenticated browser verification

| Field | Detail |
|-------|--------|
| Symptom | Repeated “build pass” with toolbar/chart overlap undetected |
| Root cause | **Confirmed pattern:** guest `/dashboard` lacks filter bar (`user?.id` gate) — IMP-02D |
| Resolution | Documented limitation; playbook now mandates authenticated checks |
| Prevention | Stage 4 verification table in playbook |

---

## What worked well

- **Dedicated investigation IMP (02E)** before corrective IMP-02F reduced guesswork on timestamp semantics.
- **Shared chart primitives** consumed by desktop and mobile wrappers.
- **Scoped CSS** under `data-tt-dashboard-v2` without shell changes.
- **Focused unit tests** for bucket aggregation.
- **Product direction doc** clarifying iOS floor vs desktop improvement.

## What caused rework

- Implementing V2 layout before toolbar **intrinsic sizing** audit.
- Assuming mobile chart implementations implied desktop parity.
- Global legacy CSS (`dashboardCanvas.css`) interacting with new flex layouts.
- Separating “visual IMP” from “data path IMP” without a parity matrix per chart.

## Techniques to reuse

- `lib/analytics/dashboardChartBuckets.ts` pattern for chart-only semantics.
- `writeDashboardChartDrilldown` + trades page client filter pattern.
- `ChartWhenSized` / fixed hero embed for bounded charts.
- V2 filter `filterLayout` variants on shared pickers.
- IMP report + progress tracker pairing.

## Trades appearance migration (IMP-03B.1 — cross-page lesson)

| Issue | Root cause | Resolution |
|-------|------------|------------|
| OG/light still gray on Trades | `tradesNativeTheme.css` remaps utilities only at `≥1200px` + dark; IMP-03B `tradesV2Canvas.css` was too thin | Full scoped neutralization under `[data-tt-trades-v2]` for all appearances |
| Search icon overlaps placeholder | `.tt-v2-input { padding: 0 0.75rem }` beat Tailwind `pl-10` | Dedicated `.tt-trades-v2-search-input` with `padding-left: 2.5rem` |
| Sort on own full-width row | Secondary toolbar used `flex-1` on search without fixed sort slot | `tt-trades-v2-secondary-toolbar` flex order: search → sort → more filters |

**Playbook:** [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md) § Appearance migration lessons.

## Verification steps missing (now in playbook)

- Authenticated toolbar bbox checks.
- Free vs Pro dashboard compositions in browser.
- Drilldown reconciliation (trades count vs bucket trade count).
- iOS side-by-side numeric RTV.