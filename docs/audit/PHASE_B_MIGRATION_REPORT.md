# Phase B — presentation layer adoption report

**Status:** Complete for scoped routes (Dashboard, Psychology Analytics, Scorecard & Rules, Leaderboard, Feed).  
**Not started:** Additional authenticated routes outside this list.

## Migrated routes

| Route | Root markers | Shared / component changes |
|-------|----------------|----------------------------|
| `/dashboard` | `data-tt-presentation-root` + `data-tt-presentation-migrated` on canvas | Hero Net P&L → `SignedFinancialText`; profit factor neutral in hero, stats strip, mobile chips, equity curve pills; strip P&L uses `signedPnlTextClass` |
| `/psychology/analytics` | Same markers on `data-tt-psychology-v2` main | Section kicker → `--tt-text-tertiary` (no extra opacity) |
| `/scorecard` | Same on `data-tt-scorecard-v2` page shell | `scorecardStyles.ts` → `presentationRoles` surfaces/headings/metrics/meta |
| `/leaderboard` | Same on `data-tt-leaderboard-v2` | `pnlTextClassName` delegates to `signedPnlTextClass` (all leaderboard P&L columns) |
| `/feed` | Same on `data-tt-feed-v2` | Trade card P&L → `SignedFinancialText`; captions primary text (Phase A) |

## Verification (static / automated)

- `npm run test:web-appearance` — **38/38**
- `npm run test:presentation:e2e` — **6/6** (dev showcase + hydration; not authenticated route smoke)
- `npx tsc --noEmit` — pass

**Not verified in-browser with auth:** Full desktop/mobile screenshots per route in logged-in sessions (no authenticated Playwright session in this pass). Use local dev + manual check for layout regressions.

## Remaining exceptions (intentional)

- **Categorical / status:** Scorecard compliance bar fills, streak/win-loss chips, achievement rarity, prop-firm status tones, chart series colors — unchanged.
- **Legacy canvas bridges:** `authenticatedAppearance.css` and `*V2Canvas.css` gray/blue remaps still apply outside migrated subtrees or for unmigrated legacy class stacks.
- **Dashboard v1 / widgets:** Some older dashboard modules (prop firm card, Traxs Pro, long/short legacy copy) still use legacy Tailwind status classes — not on critical V2 hero path.
- **Psychology Coach** (`/psychology/coach`): Not in Phase B list; same patterns can be adopted later with one marker on coach root.
- **Feed modal / legacy non-v2 paths:** `FeedPostDetailModal` still uses emerald/red on non-v2 modal chrome.

## Commits

Separate local commits per route (or shared primitive), branch `work/web-onboarding-ios-parity-20261217`. No push/deploy.