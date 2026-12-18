# Web appearance consistency — Phase 4 remediation report

**Date:** 2026-12-18  
**Branch:** `work/web-onboarding-ios-parity-20261217`  
**Goal:** Final major implementation pass before comprehensive visual QA.

## Local commits (reversible)

| # | Area |
|---|------|
| 1 | Confirmed bugs: `og` selectors, dashboard terminal semantic headings/values |
| 2 | Charts: `chartTheme` tokens, Recharts consumers, global/canvas chart CSS |
| 3 | Settings: custom editor readability copy, trading rules label tokens |
| 4 | Utility pages + legacy: `tt-phase4-dark` typography, remaining dark-only inventory |

## 1. Confirmed bugs fixed

| File | Change |
|------|--------|
| `profileV2Canvas.css` | `tradetraxs-og` → `og` (OG page chrome active again) |
| `importV2Canvas.css` | Same; OG text uses `--tt-text` |
| `streaksV2Canvas.css` | Same |
| `achievementsV2Canvas.css` | Same |
| `DashboardDesktopTerminal.tsx` | Panel titles → `tt-dash-section-title`; metrics → `tt-dash-value` / P&amp;L tokens; removed reliance on legacy `text-white` / `text-blue-300` |

**iOS:** `tradetraxs-og` in native screenshot fixtures unchanged (not web `data-tt-appearance`).

## 2. Charts and data visualizations

- **`lib/chartTheme.ts`:** `chartStrokePositive`, `chartStrokeNegative`, `chartStrokeAccent`, `chartStrokeEquity`, signed bar fill helpers.
- **Consumers:** `DashboardEquityCurve`, `DashboardWeekdayChart`, `BacktestLabStrategyComparisonChart`, `leaderboard/page.tsx` (categorical series preserved), `ProfileInsightsPageClient` sparkline.
- **`authenticatedAppearance.css`:** Grid/tick rules apply to all appearances; axis tick fill for dark/OG/custom; collapsed 13 duplicate dark+light attribute selector pairs to `html[data-tt-appearance]`.
- **`dashboardCanvas.css`:** Dashboard-scoped Recharts tooltip/grid uses `--tt-chart-*` / `--tt-text` (removed hardcoded `#3a4654` / OG-only stroke hacks).

**Still attribute-remapped (intentional):** Legacy hex strokes in older markup are remapped via CSS where TSX not yet migrated. Categorical series (sessions pie, leaderboard average vs best vs worst, psychology status hues) remain distinct.

**Not migrated TSX:** `PerformanceShareCard`, marketing ad previews, admin analytics (out of authenticated appearance scope).

## 3. Settings

- **`CustomAppearanceEditor.tsx`:** Concise note that text colors may be auto-adjusted; preview shows effective colors (derivation unchanged).
- **Trading rules / analytics settings fields:** Labels use `tt-settings-v2-label` / `tt-settings-v2-toggle-desc` instead of `text-white` / `text-gray-*`.
- Broader settings surface already covered by `settingsV2Canvas.css` legacy neutralization under `[data-tt-settings-v2]`.

## 4. Utility pages and legacy

- **`utilityDesktopTheme.css`:** All-appearance typography/glass neutralization for `.tt-phase4-dark` (help, suggestions, notifications, affiliate shell, etc.) in addition to `.tt-auth-utility-page`.
- **V2 canvases:** Import, streaks, achievements, profile OG selectors aligned with `utilityDesktopTheme` / semantic tokens.

### Remaining `html[data-tt-appearance="dark"]` blocks (~14)

| Class | Purpose |
|-------|---------|
| Root `html[data-tt-appearance="dark"]` | Dark preset token block (required) |
| Lines ~169–568 | Dialog/app shell OG-era navy overrides (differs from light surfaces) |
| Dialog/tooltip ~723+ | Modal chrome dark+light pairs (light uses different elevation) |
| Leaderboard ~1043+ | Native-surface leaderboard OG chrome + legend (theme-specific) |

**Not removed:** Intentional light-only fixes (switches, file inputs, violet badges), story/clip exclusions, OG marketing gradients on utility OG mode.

## Custom color fidelity

Unchanged algorithm. Editor now documents raw hex vs preview per Phase 3 proposal.

## Verification

| Check | Result |
|-------|--------|
| `npm run test:web-appearance` | **30/30** pass |
| `tsc --noEmit` | Unrelated mobile shell errors remain in working tree (see below) |
| Browser computed colors | Limited — `/dashboard` reachable (200) without authenticated CDP session this pass |

### TypeScript (workspace)

Appearance Phase 4 files: **clean**. Remaining errors are mobile workstream (`MobileWebHamburgerMenu`, `Navbar` duplicate `demoActive`, `MobileWebShellNavActions` haptic types). Resolve before final QA; not introduced by Phase 4 commits.

## Intentional color exceptions (carry into visual QA)

Story/clip viewers, achievement rarity, copy-trade purple, live/destructive reds, OG dashboard gradient quick actions, Google brand icon, marketing pages, session bucket categorical colors, prop eval status dots.

## Readiness for final visual QA

**Ready** for manual 4×2 matrix (Dark, Light, OG, Custom × diagnostic palettes) with emphasis on:

- Dashboard terminal headings vs chart hero equity line (accent vs P&amp;L green)
- Leaderboard multi-series chart + “You” line
- Settings custom editor copy + preview
- Help / affiliate / import on Light and Custom
- OG profile/import/streaks/achievements backgrounds

**Follow-up (optional):** Migrate remaining dashboardCanvas dark-only accent overrides to token-based OG rules; TSX pass on `TradingRuleTemplatesField` glass classes (CSS remapped under settings V2).