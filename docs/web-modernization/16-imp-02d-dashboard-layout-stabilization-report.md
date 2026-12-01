# IMP-02D — Dashboard Layout Stabilization (completion report)

**Status:** Implementation corrected for PO re-review. **Not** visually approved.

**Branch:** `web-modernization` (uncommitted)

## 1. Root cause — overlapping toolbar controls

- `DashboardV2FilterBar` constrained account/mode slots to ~11.5rem via `.tt-v2-filter-control`, while `TradeAccountPicker` with `filterLayout="dashboard"` applied `ACCOUNT_DROPDOWN_DASHBOARD_FILTER_WRAPPER_CLASS` (`md:w-[23rem]` / `md:min-w-[23rem]`).
- The account trigger was wider than its flex slot, so it painted over the account-mode select and date-range button.
- Legacy `SELECT_FILTER_TRIGGER_CLASS` (`bg-[#0f172a]`, fixed widths) fought V2 semantic surfaces and did not share the toolbar’s height/gap rhythm.

## 2. Root cause — equity chart overflow

- At `min-width: 1200px`, `dashboardCanvas.css` applies to all `[data-tt-dashboard-canvas]` canvases (including V2):
  - `.tt-dash-equity-plot--hero { flex: 1 1 auto; min-height: 360px; }`
- V2 hero used `HeroEquityPlot` (ResizeObserver) inside a `flex-1` wrapper, so the plot grew past the equity card and overlapped the scorecard row below.
- Duplicate “Equity Curve” header inside the card plus Net P&L header added vertical pressure.

## 3. CSS and component corrections

| Area | Change |
|------|--------|
| Toolbar | `filterLayout="v2"` on `TradeAccountPicker`; `ACCOUNT_DROPDOWN_V2_FILTER_*` tokens; flex slots (`.tt-v2-filter-slot--*`) in `dashboardV2Canvas.css`; semantic `.tt-dash-v2-toolbar-select` for mode dropdown |
| Equity | `v2HeroEmbed` on `DashboardEquityCurve` — fixed 200px `ChartWhenSized`, no duplicate hero title, no ResizeObserver fill; legacy 1200px flex/min-height neutralized under `[data-tt-dashboard-v2]` |
| Hero grid | `align-items: stretch`; equity/perf cards `h-full`; removed equity card `max-height: 400px` cap |
| Net P&L | Removed neutral `text-[color:var(--tt-text)]` so `dashV2SignedPnlClass` applies semantic P/L color |
| Scorecard | V2-scoped surface overrides on `[data-testid^="dashboard.scorecard"]` to match `dashV2Card` |
| Spacing / mosaic | `tt-dash-v2-section-gap`, major vs subsection title styling, `SignedColumns` height relaxed (`h-36` → content-sized) |
| Charts whitespace | `min-height` / `max-height` on weekday/hour column charts |

**Files touched:** `dashboardV2Canvas.css`, `DashboardV2FilterBar.tsx`, `DashboardV2HeroPerformance.tsx`, `DashboardEquityCurve.tsx`, `TradeAccountPicker.tsx`, `accountDropdownStyles.ts`, `DashboardV2ChartsMosaic.tsx`, `page.tsx`.

## 4. Remaining legacy styling corrected

- Toolbar mode trigger uses V2 nested surface tokens (not `#0f172a` glass).
- Scorecard panel glass (`bg-white/5`) overridden on V2 dashboard only.
- Mosaic section cards still inherit legacy `Panel` markup; V2 canvas neutralizes borders/backgrounds via existing mosaic rules.

## 5. Responsive behavior

- Toolbar: flex-wrap with independent slots; actions stay `margin-left: auto`.
- Hero: single column &lt;768px; 3fr/2fr from 768px with stretched row heights.
- Mosaic grids unchanged at 900px breakpoint.

## 6. Build and lint

- `npm run build` — **success** (Next.js 16.2.3).
- ESLint on edited TS/TSX files — **no issues** (full-repo `npm run lint` still reports pre-existing third-party noise).

## 7. Browser verification

| Viewport | Authenticated | Notes |
|----------|---------------|--------|
| 1440×900 | **No** (guest `/dashboard`) | `data-tt-dashboard-v2` present; equity & perf cards **same height** (410px, bottoms aligned); **no horizontal overflow**; filter toolbar **not rendered** (`user?.id` gate) |
| 1366×768, 1920×1080, 2560×1440, 1024×768, 390×844, 360×800 | **Not run** | Requires logged-in session for toolbar, scorecard, and chart overlap checks |
| Sidebar expanded/collapsed | **Not run** | Shell untouched per protection rules |

**Limitation:** PO-requested authenticated bounding-box checks (toolbar intersections, equity vs scorecard, dropdown clipping) were **not** completed in this environment without a signed-in user. Guest verification partially confirms hero card alignment and page width only.

## 8. Remaining limitations

- Authenticated toolbar and populated equity curve not verified in browser here.
- Mobile V2 filter UX still flows through legacy `DashboardFilters` mobile paths (unchanged).
- Scorecard/Rules height pairing depends on content; discipline grid uses `stretch` but unequal inner content may still differ slightly.

## 9. Protected-path confirmation

**Not modified:** global sidebar, global header, app shell, navigation, appearance palettes, design-system preview, `native-ios/`, Supabase/RPCs, analytics math, feature flags, auth/billing.

**No** commit, push, or deploy.