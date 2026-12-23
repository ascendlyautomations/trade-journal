# Web appearance Phase 1 — implementation report

**Date:** 2026-12-23  
**Rollback branch:** `backup/pre-web-appearance-phase1-20251223` (points at pre-change `HEAD`; working tree may contain other uncommitted work)  
**Product decision applied:** Light primary actions use **`#0891b2`** (`--tt-accent` in `web-v2-appearance.css`). Dark and OG preset hex values unchanged.

---

## Summary

Phase 1 establishes a **single primary interactive color** (`--tt-accent`) across presets and Custom, removes duplicate preset palette definitions from `authenticatedAppearance.css`, unifies portaled Tailwind `--accent` mapping, and aligns shared primary controls (`.tt-v2-btn-primary`, sidebar Create, profile Trade Room / Follow) on token hover/pressed states instead of `filter: brightness`.

No new global override stylesheet. No preference schema changes. No iOS changes.

---

## Files changed (Phase 1 scope)

| File | Change |
|------|--------|
| `app/web-v2-appearance.css` | Global `--tt-accent-fill: var(--tt-accent)`; legacy compat tokens (`--tt-text-label`, `--tt-text-placeholder`, tooltips, leaderboard line) on dark/light/og; `.tt-v2-btn-primary` uses `--tt-accent` + hover/pressed |
| `app/authenticatedAppearance.css` | Removed duplicate dark/light `--tt-*` palette blocks; scoped `--accent` → `--tt-accent`; remediation backgrounds use `--tt-accent` |
| `lib/webAppearance/deriveTokens.ts` | Custom `--tt-accent-fill: var(--tt-accent)` |
| `app/components/desktop/desktopShell.css` | Create button hover/pressed tokens |
| `app/components/profile/profileV2Canvas.css` | Trade Room button hover/pressed tokens |
| `app/components/profile/profileV2Interactions.css` | Follow primary hover/pressed tokens |
| `lib/socialEmptyStateCta.ts` | Comment update |
| `lib/webAppearance/accentContract.test.ts` | New contract tests |
| `e2e/presentation/showcase-computed-styles.spec.ts` | Assert primary bg === `--tt-accent`; accent === fill |
| `package.json` | Include `accentContract.test.ts` in `test:web-appearance` |
| `docs/appearance/LEGACY_COLOR_REMEDIATION_PLAN.md` | Phase 2 plan |
| `docs/appearance/phase1-verification/*` | Computed color JSON + screenshots |

---

## Tokens

| Token | Status |
|-------|--------|
| `--tt-accent` | **Canonical** primary interactive fill, links chrome, chart series default |
| `--tt-accent-hover` / `--tt-accent-pressed` | **Retained** — shared interaction derivation |
| `--tt-on-accent` | **Retained** — preset pairs unchanged; Custom via `pickOnColor` |
| `--tt-accent-fill` | **Deprecated alias** → `var(--tt-accent)` (global + custom derive) |
| Tailwind `--accent` / `--color-accent` | **Unified** to `--tt-accent` under app/dialog/menu scopes |

**Removed from `authenticatedAppearance.css`:** duplicate preset assignments for page, surface, accent, fill, financial tokens (now solely from `web-v2-appearance.css`).

**Preserved via migration into v2:** `--tt-text-label`, `--tt-text-placeholder`, `--tt-tooltip-bg/text`, `--tt-leaderboard-you-line` (previously only on auth `html` blocks).

---

## Before / after computed colors (browser)

Captured on `/dev/web-v2-design-system` → `showcase.button-primary` (see `docs/appearance/phase1-verification/computed-colors.json`).

| Appearance | Before (audit) | After (measured) |
|------------|----------------|------------------|
| **Light** primary btn | `rgb(78, 196, 224)` (#4ec4e0 fill) | **`rgb(8, 145, 178)`** (= `--tt-accent` `#0891b2`) |
| **Light** accent vs fill | Mismatched | **Identical** `rgb(8, 145, 178)` |
| **Dark** primary | `rgb(78, 196, 224)` | **Unchanged** `rgb(78, 196, 224)` |
| **OG** primary | `rgb(59, 130, 246)` | **Unchanged** `rgb(59, 130, 246)` |
| **diagnostic-v1** (black accent) | N/A | Primary **`rgb(0, 0, 0)`** |
| **diagnostic-v2** (purple accent) | N/A | Primary **`rgb(109, 40, 217)`** |

Screenshots: `docs/appearance/phase1-verification/showcase-primary-{dark,light,og,diagnostic-v1,diagnostic-v2}.png`  
Presentation showcase E2E also writes: `docs/audit/screenshots/presentation-showcase/showcase-*.png`

---

## Automated test results

| Suite | Result |
|-------|--------|
| `npm run test:web-appearance` | **70/70 pass** (includes new `accentContract.test.ts`) |
| `npm run test:presentation:e2e -- --grep "presentation roles"` | **5/5 pass** (dark, light, og, diagnostic-v1, diagnostic-v2) |
| `npx tsc --noEmit` | **Not clean** — existing `.next/dev/types/validator.ts` errors in generated Next types (unrelated to Phase 1) |

---

## Verification limitations

- **Authenticated routes** (Profile live page, Dashboard, Trades, sidebar collapse) were not exhaustively screenshot-automated in this pass; contract is proven on design-system showcase + unit/E2E token probes. Recommend manual matrix before release (listed in audit §15).  
- **Profile / sidebar parity** is **statically aligned** (all use `var(--tt-accent)` / `tt-v2-btn-primary`); re-verify on `/profile/[id]` in Light after deploy.  
- **Remaining `filter: brightness` primary hovers** in feed, explore, achievements, backtest, withdrawals, expense tracker canvases — **Phase 2** (see legacy plan).

---

## Remaining legacy styling conflicts

- ~1,850 legacy Tailwind color pattern hits in `app/**/*.tsx` (unchanged count; see `LEGACY_COLOR_REMEDIATION_PLAN.md`).  
- `html[data-tt-appearance="light"]`-only patch sheets and OG-scoped canvas exceptions.  
- Hardcoded navy dropdown (`accountDropdownStyles.ts`) — **Custom blocker**.  
- Canvas rules still referencing `var(--tt-accent-fill)` by name (alias resolves correctly; rename optional in Phase 2).

---

## iOS / persisted preferences

| Area | Impact |
|------|--------|
| **iOS native** | **None** — web CSS only |
| **`web_appearance_preferences` JSON** | **None** — still 8 custom colors + mode; no migration |
| **`tt-web-appearance-custom-derived` cache** | May contain old literal `accent-fill` hex until user toggles appearance or cache rebuild (`ensureDerivedCustomVars`); inline alias on new derives is `var(--tt-accent)` — functionally equivalent |

---

## Regressions / issues

- **None identified** in automated suites.  
- **User-visible:** Light **all** `.tt-v2-btn-primary` controls darken from cyan to `#0891b2` — **intended**.  
- **Risk:** Any code that depended on auth-only page/surface hex differing from v2 now follows **v2 only** (e.g. light page `#f4f6f8` not auth `#f6f8fa`) — subtle background shifts possible on unmigrated routes.