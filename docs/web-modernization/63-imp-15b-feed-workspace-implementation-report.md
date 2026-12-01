# IMP-15B — Feed Web V2 Workspace, Filters & Responsive Shell

**Status:** Implemented — **verification pending (product owner visual/functional review)**  
**Date:** 2025-12-01  
**Authority:** [62-imp-15a](./62-imp-15a-feed-web-v2-preflight-report.md); layout **Option C**.

---

## Summary

Pass 1 establishes a scoped Feed V2 canvas, adaptive desktop workspace (720px timeline + optional discovery rail), semantic filter/mode/stories/rail presentation, and controlled extraction of the layout shell. **No** ranking, impression, bootstrap, engagement, story viewer, or card-interior changes.

---

## Workspace layout

| Element | Implementation |
|---------|----------------|
| Canvas | `[data-tt-feed-v2].tt-feed-v2-page` + `app/components/feed/feedV2Canvas.css` |
| Column measure | `data-tt-feed-column` / `.tt-feed-v2-column` — `container-type: inline-size` |
| Timeline max width | `45rem` (~720px) |
| Rail width | `minmax(17.5rem, 20rem)` (~280–320px) |
| Gutter | `1.5rem` (24px) |
| Rail breakpoint | `@container feed-v2-column (min-width: 66rem)` → **1044px** available column width |
| Rail eligibility (JS) | `useFeedDiscoveryRailEligible` — same **1044px** threshold for fetch gating |
| Shell component | `FeedV2Workspace.tsx` |

Legacy `socialDesktopTheme.css` feed grid **neutralized** under `[data-tt-feed-v2]`; layout no longer depends on viewport-only `1280px`.

---

## PO decisions (IMP-15A §36)

| Decision | IMP-15B action |
|----------|----------------|
| Layout Option C | **Implemented** |
| Retain ~720px timeline | **Implemented** (`45rem`) |
| Livestream discovery on rail | **Deferred** (IMP-15I); no placeholder |
| Global feed realtime inserts | **Unchanged** |
| `feedRotatingRank` cutover | **Not enabled** |
| Story creation entry | **Preserved** (carousel + compose) |
| Desktop comments modal vs drawer | **Unchanged** |
| Shared trade card scope with IMP-14 | **Unchanged** (no card edits) |
| IMP-05 vs IMP-15 naming | Tracker uses **IMP-15B–15K**; legacy IMP-05 row retained |

---

## Component extraction boundaries

| Component | Role | Data ownership |
|-----------|------|----------------|
| `FeedV2Workspace` | Column + workspace grid/flex | Route only |
| `feed/page.tsx` | Timeline, loaders, RT, engagement | Unchanged |
| `FeedContentToggle` / `FeedModeToggle` | Filter/scope UI + V2 classes | Props from route |
| `FeedStoriesBar` | Carousel presentation | `useActiveStories` + route |
| `FeedRightRail` | Discovery composition | `discoveryActive` gate |
| Card components | **Not modified** | IMP-15C–F |

---

## Appearance

- Web feed root: removed default `tt-phase1-dark text-white`; semantic page via `--tt-page` / `--tt-text`.
- Native iOS WebView: retains `tt-phase1-dark text-white` on feed root.
- Filters, scope toggle, stories labels, rail panels, load-more, empty links, retry use scoped V2 classes (light / dark / OG via global `data-tt-appearance`).
- **Card interiors** still legacy utilities — defects logged for IMP-15C–F.

---

## Ranking & impression protection

- **Verified:** No changes to `lib/backendV2/flags.ts`, `feedBootstrapRepository`, `feedRotatingSession`, `feedImpressionRecorder`, or `useFeedImpressionTracker`.
- Impression observers unchanged; layout does not mount duplicate timelines for desktop/mobile except pre-existing **clips immersive** split (unchanged).

---

## Performance

| Check | Result |
|-------|--------|
| New bootstrap / RT / polling | **None added** |
| Rail fetch when hidden | **Suppressed** via `discoveryActive` |
| HAR before/after | **NOT RUN** (no staging JWT) |

---

## Verification

| Layer | Result |
|-------|--------|
| `tsc` — IMP-15B paths | **Pass** (no errors in touched feed files) |
| ESLint — touched feed files | **Pass** on new/edited components; `feed/page.tsx` has **pre-existing** `@typescript-eslint/no-explicit-any` |
| `npm run build` | **Fail** — unrelated `ImportPageContent.tsx` `csvAccount` typing (pre-existing; not IMP-15B) |
| Authenticated browser (light/dark/OG, sidebar, filters, rail) | **NOT RUN** |
| Cross-platform iOS | **NOT RUN** |

Functional regression risk is **low** for data paths; **RTV required** for appearance across three modes and sidebar expand/collapse at 1366×768 and 1440×900.

---

## Shared Profile coordination

No edits to `app/profile/**` or shared trade card components. Feed V2 CSS scoped under `[data-tt-feed-v2]` only.

---

## Remaining findings (deferred)

| ID | Theme | Package |
|----|-------|---------|
| IMP-15A-003 | Engagement fragmentation | IMP-15F |
| IMP-15A-004 | Card-level light contrast | IMP-15C–F |
| IMP-15A-006–007 | Story likes / analytics / DM viewer | IMP-15G |
| IMP-15A-010 | Clip playback coordinator | IMP-15E |
| IMP-15A-012 | Livestream discovery | IMP-15I |
| IMP-15A-001–002 | Rotating rank / impressions | IMP-15J + PO staging |
| IMP-15A-015 | Filter bar scroll-hide | Pass 2 backlog |

### Pass 2 refinements (backlog)

- P2-Feed-001: Card interiors semantic tokens (per content type).
- P2-Feed-002: EmptyState component theme-aware defaults inside feed canvas.
- P2-Feed-003: Native filter bar scroll-collapsible parity.

### Pass 3

- Enable `feedRotatingRank` only after IMP-15J RTV + protected staging checklist.

---

## Files touched

- `app/(app)/feed/page.tsx` — canvas, workspace wiring, rail gate
- `app/components/feed/feedV2Canvas.css` *(new)*
- `app/components/feed/FeedV2Workspace.tsx` *(new)*
- `lib/useFeedDiscoveryRailEligible.ts` *(new)*
- `FeedContentToggle.tsx`, `FeedModeToggle.tsx`, `FeedStoriesBar.tsx`
- `FeedRightRail.tsx`, `FeedSuggestedTraders.tsx`, `FeedPopularRooms.tsx`
- `FeedLoadMoreFooter.tsx`
- `docs/web-modernization/21-web-v2-implementation-playbook.md` — Feed lessons

---

**Stop for PO review** before IMP-15C.

*End of IMP-15B*