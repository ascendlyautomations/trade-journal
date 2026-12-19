# Dashboard surface hierarchy remediation

**Date:** 2025-12-18  
**Scope:** Dashboard V2 under shared presentation (`data-tt-presentation-migrated`)  
**Status:** Implemented locally — awaiting approval before broadening to other routes.

## Canonical hierarchy

| Level | Role | Token |
|------:|------|-------|
| 0 | Application page background | `--tt-page` |
| 1 | Standalone cards and primary content containers | `--tt-surface` |
| 2 | Subcards, metric tiles, inset panels inside L1 | `--tt-surface-nested` |
| 3 | Interactive / selected / chart-track surfaces | Existing semantic tokens |

Classification follows **visual hierarchy**, not component filename or DOM depth alone.

## Root cause (Dashboard)

`dashboardV2Canvas.css` remapped legacy Tailwind glass utilities (`rounded-xl border border-white/10 bg-white/10`) to **`--tt-surface-nested`** for all matches, including **standalone widget shells**. A second broad rule forced `bg-white/10` inside mosaic/insights/desktop-lower to nested with `!important`, often beating section-level surface rules.

Many widgets use a **`div`** root (not `section`) with the legacy stack, so section-only surface rules never applied.

## Changes

1. **`dashboardV2Canvas.css`** — Level 1: `section` and `div` legacy card shells → `--tt-surface` + card shadow. Level 2: descendants inside L1 shells → `--tt-surface-nested`. V2 canvas no longer maps standalone insight shells to nested; legacy V1 canvas-only path unchanged. Light appearance uses `var(--tt-surface)` instead of hardcoded white.
2. **`TradingRulesCompliancePanel.tsx`** — `insetPanelClass` (nested) vs `standalonePanelClass` (surface); `compact` dashboard uses inset/appropriate shell inside outer `dashV2Card`.
3. **`AppCard.tsx` / `presentationRoles.ts`** — `data-tt-pres-surface-level` for tests and tooling.
4. **Showcase + Playwright** — Fixture legacy glass card under `data-tt-dashboard-v2`; computed-style assertions for standalone vs nested across dark, light, OG, diagnostic v1/v2.

## Verification

- **Automated:** `e2e/presentation/showcase-computed-styles.spec.ts` (surface background assertions).
- **Manual / Diagnostic V2:** Open `/dashboard` with diagnostic palette v2; standalone widgets should resolve to the same effective `--tt-surface` as hero cards and quick actions.
- **Authenticated browser E2E on live dashboard:** Not run in this pass (requires signed-in session). Showcase uses production dashboard hero + mosaic fixture with the same canvas CSS import as the dev page.

Recommended re-run after pull:

```bash
npm run test:presentation:e2e
npm run test:web-appearance
npx tsc --noEmit
```

## Other migrated pages (not changed)

The same **“legacy glass → nested”** remap pattern exists on other V2 canvas files, for example:

- `app/(app)/trades/tradesV2Canvas.css`
- Backtest / expense tracker and similar pages noted in `SHARED_PRESENTATION_LAYER_PLAN.md`

Those routes may still show standalone cards at nested elevation until the Dashboard hierarchy is approved and the same L1/L2 rules are applied per-page. **No broad migration was started here.**

## Coordination

Phase D migration commits are complete; this work is an additive commit on the same branch (`work/web-onboarding-ios-parity-20261217`) and touches only presentation surface classification + dashboard canvas CSS.