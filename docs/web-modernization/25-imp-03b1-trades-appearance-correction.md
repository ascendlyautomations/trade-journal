# IMP-03B.1 — Trades Appearance & Toolbar Corrections

**Date:** 2025-11-30  
**Status:** Complete — **awaiting visual PO review**  
**Parent:** [24-imp-03b-trades-list-implementation-report](./24-imp-03b-trades-list-implementation-report.md)

---

## Confirmed CSS root causes

1. **`tradesNativeTheme.css`** — Remaps legacy Tailwind glass utilities only for `html[data-tt-appearance="dark"]` at **`min-width: 1200px`**. TradeTraxs OG and Light kept `bg-white/10`, `text-white`, and blue/gray Tailwind on most controls.
2. **`tradesV2Canvas.css` (pre-03B.1)** — Only focus ring + KPI hook; **no** legacy utility neutralization → semantic classes added in TSX did not affect computed styles.
3. **`.tt-v2-input` + `pl-10`** — Global input padding shorthand overrode left padding; search icon and placeholder overlapped.
4. **Secondary toolbar markup** — Search `flex-1` + sort after More filters; sort appeared on a wrapped full-width row.

---

## Corrections applied

| Area | Change |
|------|--------|
| **Scoped canvas** | Expanded `tradesV2Canvas.css`: page background, legacy utility neutralization, KPI tokens, layout toggle, trade cards, portaled dialog |
| **Search** | `.tt-trades-v2-search-input` with icon at `left: 0.75rem`, `padding-left: 2.5rem`; desktop + mobile |
| **Toolbar** | `.tt-trades-v2-secondary-toolbar`: **Search → Sort → More filters**; sort `max-width: 11.5rem` |
| **Share** | `PerformanceShareButton` `variant="v2"` on trades filter bar |
| **KPIs** | `data-tt-trades-kpi` + semantic label/value classes |
| **Layout toggle** | `.tt-trades-v2-layout-toggle` token states |
| **Dialog** | `data-tt-trades-v2-dialog` on desktop filters (centered `max-w-lg`, not mobile sheet) |
| **Page chrome** | Removed forced `text-white` on trades page wrapper |

**Functionality:** unchanged (filters, pipeline, pagination, drilldown).

---

## Verification

| Check | Result |
|-------|--------|
| `npm run build` | **Pass** |
| Authenticated browser (3 appearances) | **Not run** in agent session |

**PO visual matrix:** Dark / Light / OG — filter bar, KPIs, one trade card, search field, More Filters dialog, List/Photos toggle.

---

## Playbook / lessons

- [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md) — § **Appearance migration lessons (IMP-03B.1)**
- [20-dashboard-implementation-retrospective](./20-dashboard-implementation-retrospective.md) — Trades appearance table

---

## Protected paths

No changes to native iOS, Supabase, flags, global palettes, or shell.