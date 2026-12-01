# IMP-03E.2 — Calendar Controls & Year View Refinement

**Status:** Implemented — verification pending (PO visual review)  
**Date:** 2025-11-30  
**Scope:** Toolbar, mode select contrast, scope toggle, yearly stats scope, V2 year view — no backend/native changes.

## Summary

| Area | Change |
|------|--------|
| Toolbar | Single filter row; wider account flex; narrower mode (7.25–7.75rem); Month/Year on same row at `md+`; 8–10px gaps |
| Mode dropdown | Trades-parity `menuClassName`, portaled menu, canvas `text-white` → `var(--tt-text)` on trigger |
| Scope toggle | Selected segment uses `--tt-accent` / `--tt-on-accent` |
| Stats panel | **Yearly Statistics** with `collectCalendarTradesForYear` + `computePeriodTradeStats`; mobile shows panel in year view |
| Year view | New `CalendarV2YearView` — month cards match day-cell semantics; larger summary + chart typography; fixed-height bar chart |

## Tests

- `collectCalendarTradesForYear` + annual vs monthly stats in `lib/calendarTradeAggregation.test.ts`

## Verification

| Check | Result |
|-------|--------|
| `npm run build` | **Failed** — pre-existing TS error in `ScorecardDisciplineBreakdown.tsx` (`ScorecardInsight` export); not introduced by this pass |
| `collectCalendarTradesForYear` unit test | Added in `lib/calendarTradeAggregation.test.ts` (run with project `test:lib-units` harness — file not yet listed in npm script) |
| Browser RTV (3 appearances) | Not run in agent |

## Protected paths

Unchanged — Supabase, native iOS, global palettes, shell.