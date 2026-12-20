# Dashboard semantic verification (diagnostic custom palette)

Use custom palette **diagnostic 1**: page `#b6cce2`, surface `#e5d1d1`, text `#ff0000` (primary), textSecondary `#006aff` (blue), positive `#058f38`, negative `#ff0000`.

Authenticated browser verification was not re-run in-agent; validate visually on `/dashboard` with your signed-in session.

## Root causes fixed (component / scoped CSS)

| Defect | Cause | Fix |
|--------|--------|-----|
| Section titles (Net P&L, Performance overview, Trading rules) blue | `dashV2SectionTitle` used `--tt-text-tertiary` | `--tt-text` in `dashboardV2Styles.ts` |
| Positive Net P&L / expectancy red | `.tt-v2-metric` and `.tt-dash-v2-metric-primary` forced `color: var(--tt-text)` over Tailwind financial classes | Removed base color from `web-v2-appearance.css` and `dashboardV2Canvas.css`; default neutral on components |
| Zero P&L colored positive/negative | `>= 0` checks | `dashboardSignedPnlPositiveFlag` / `signedPnlTextClass` (0 → primary) |
| Worst hour +$55 red | Label forced `--tt-negative` | Amount colored by `signedPnlTextClass(amount)` in `DashboardStatsGrid`, `DashboardHourTimeline` |
| Legacy green/red Tailwind on KPIs | `dashboardDailyRecordsDisplay` | Semantic `--tt-positive` / `--tt-negative` classes |
| Insight cards inconsistent surfaces | `border-white/10 bg-white/10` | `--tt-surface` / `--tt-border` in `dashboardInsightStyles.ts` |
| Actions inconsistent | `text-blue-300/400` | Shared `dashV2LinkAction` (`--tt-text-link`) |
| Compliance stats non-semantic | `TradingRulesCompliancePanel` legacy grays/blues | Semantic tokens + `dashV2CardNested` |
| Chart/widget headings blue | `text-blue-300` on `h2` | `dashboardWidgetHeadingClass` → `tt-dash-section-title` |
| Sidebar faded | Nav links `--tt-text-muted` | `--tt-text-secondary` in `desktopShell.css` |

## Manual check matrix (expected under diagnostic palette)

| Element | Role | Expected token | Source |
|---------|------|----------------|--------|
| Net P&L title | Section heading | `--tt-text` (red) | `DashboardV2HeroPerformance` / `dashV2SectionTitle` |
| Net P&L value | Signed P/L | `--tt-positive` if > 0 | `dashV2SignedPnlClass` on `.tt-v2-metric` |
| Performance overview title | Section heading | `--tt-text` | same |
| Expectancy (hero grid) | Signed P/L | `--tt-positive` if > 0 | `PrimaryMetric` tone |
| Metric strip labels | Label | `--tt-text-secondary` (blue) | `dashV2Label` / `tt-dash-label` |
| Zero-dollar metrics | Ordinary metric | `--tt-text` | `signedPnlTextClass(0)` |
| Worst hour amount | Signed P/L | By sign, not label | `DashboardHourTimeline` / stats grid |
| Scorecard title | Card heading | `--tt-text` | `scorecardTitleClass` |
| View Breakdown | Action | `--tt-text-link` | `dashV2LinkAction` |
| Compliance score kicker | Subheading | `--tt-text` | `TradingRulesCompliancePanel` |
| Followed / violations counts | Status (not P/L) | positive / negative semantic | `MotionStats` |
| Sidebar nav (inactive) | Nav label | `--tt-text-secondary` | `desktopShell.css` |
| Insight panel titles | Card heading | `--tt-text` | `tt-dash-insight-panel-title` (canvas CSS) |

## Regression tests

`npm run test:web-appearance` includes `lib/dashboardSemanticPresentation.test.ts` (P/L flag, KPI classes, section title token, alignment with `signedPnlTextClass`).