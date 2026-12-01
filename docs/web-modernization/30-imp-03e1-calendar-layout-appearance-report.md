# IMP-03E.1 — Calendar Layout & Appearance Corrections

**Status:** Implemented — verification pending (PO visual review)  
**Date:** 2025-11-30  
**Scope:** Layout and appearance only — no data architecture changes.

## Changes

1. **Unified card** — `.tt-calendar-v2-main-card` wraps navigation, filters, month/year scope, weekday row, grid, week totals, and year view.
2. **Toolbar** — Row 1: period nav + Today; row 2: account (flex) + mode + month/year (desktop one line, `tt-trades-v2-toolbar-select` on mode).
3. **Grid** — Tighter week spacing; consistent aspect-ratio cells; clearer borders; Light-friendly P/L tints; selected/today rings.
4. **Monthly statistics** — `variant="calendarV2"` token labels/values/section titles; section dividers; desktop scroll removed; panel top-aligned with calendar card.
5. **Formatting** — `formatSignedTradeCardPnl` for calendar money (2 decimals); `—` for unavailable stats unchanged.
6. **Light contrast** — Stats and controls use `--tt-*`; portaled menus under `body:has([data-tt-calendar-v2])`.

## Verification

| Check | Result |
|-------|--------|
| `npm run build` | **Passed** (Next.js 16.2.3) |
| Browser RTV (3 appearances, sidebar widths) | Not run in agent |

## Protected paths

Unchanged — no backend, native iOS, or global palette edits.