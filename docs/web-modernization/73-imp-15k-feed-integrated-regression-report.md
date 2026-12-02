# IMP-15K — Feed Web V2: Integrated Regression & Pass 1 Closure

**Status:** Complete — **Pass 1 implementation closed; integrated runtime verification pending (PO review)**  
**Date:** 2025-12-01  
**Depends on:** [IMP-15A](./62-imp-15a-feed-web-v2-preflight-report.md)–[15J](./72-imp-15j-feed-lifecycle-ranking-readiness-report.md)

---

## Closure classification

| Gate | Status |
|------|--------|
| **Feed Web V2 Pass 1 implementation** | **Complete** (15A–15I visual/behavior packages + 15J readiness + 15K audit) |
| **Integrated authenticated runtime verification** | **Pending** — browser matrix not executed |
| **Production release readiness** | **Not claimed** — unrelated `next build` blocker + ranking/impression staging |

**Statement:** **Feed Web V2 Pass 1 implementation complete — runtime verification pending.**

---

## IMP-15A–15K completion matrix

| ID | Package | Pass 1 status | RTV |
|----|---------|---------------|-----|
| 15A | Preflight audit | Complete | Source |
| 15B | Workspace / filters / shell | Implemented | Deferred P2 |
| 15C | Trade cards | Implemented | Deferred P2 |
| 15D | Posts & achievements | Implemented | Deferred P2 |
| 15E | Clips playback | Provisionally approved | Deferred P2 |
| 15F | Engagement & comments | Provisionally approved | Deferred P2 |
| 15G | Stories carousel & viewer | Provisionally approved | Deferred P2 |
| 15H | Story creation | Provisionally approved | Deferred P2 |
| 15I | Discovery & livestreams | Pass 1 approved | Deferred P2 |
| 15J | Lifecycle & ranking readiness | Complete | Staging only |
| 15K | Integrated regression | **This report** | Not run |

---

## Localized corrections (15K)

| Change | Reason |
|--------|--------|
| `lib/feedSuggestedTradersSelection.ts` | Pure selection helpers — **node:test** without pulling demo/`@/` chain |
| `lib/feedSuggestedTraders.ts` | Re-export selection; fetch unchanged |
| `lib/feedLiveNowPresentation.ts` | Inline `communityLiveHref` (same query shape as `buildTradeRoomHref` live branch) — testable without `notificationsDisplay` graph |
| `lib/feedDiscoverySections.test.ts` | `.ts` import extension |
| `lib/feedSuggestedTraders.test.ts` | Import selection module |

**No** product behavior change intended beyond href equivalence for Live Now navigation.

---

## Integrated regression matrix (evidence class)

| Area | Automated | Source | Browser | Native iOS |
|------|-----------|--------|---------|------------|
| Workspace / rail gating | partial | verified | Not run | Not run |
| Filters (5 types) | partial | verified | Not run | Not run |
| Trade cards | pass | verified | Not run | Not run |
| Posts / achievements | pass | verified | Not run | Not run |
| Clips poster / pager | pass | verified | Not run | Not run |
| Engagement presentation | pass | verified | Not run | Not run |
| Comments | — | verified | Not run | Not run |
| Stories bar `storiesByUser` | tsx pass | verified | Not run | Not run |
| Story viewer context | — | verified | Not run | Not run |
| Story 7s video timer | — | verified gap | Not run | Not run |
| Story creation / overlays | pass | verified | Not run | Not run |
| Discovery rail | pass | verified | Not run | Not run |
| Live navigation | pass | verified | Not run | Not run |
| Bootstrap / pagination / stale gen | pass | verified | Not run | Not run |
| Rotating rank readiness | pass | verified | Not run | Ref |
| Session snapshot cursor gap | pass | verified | Not run | — |
| Cross-feature (Rooms/Sidebar/Profile) | — | verified | Not run | Not run |
| Appearance / responsive matrix | — | — | **Not run** | **Not run** |

### FeedStoriesBar regression (15G)

`storiesByUser={storiesByUser}` from `useActiveStories` on **feed** — **source verified**. Project `tsc` reports **no** errors under `app/(app)/feed/page.tsx` or `FeedStoriesBar`.

### Story viewer context isolation

- **Feed:** multi-author `users` + cross-user nav via page callbacks — **source verified**.
- **Profile:** single author; `canGoPrevUser` / `canGoNextUser` **false** — **source verified**.
- **DM-referenced viewer:** **Deferred** (P3-Feed-003).

### Story video-duration gap (functional)

| | Creation | Viewer auto-advance |
|--|----------|---------------------|
| Limit | **10s** (`STORY_MAX_VIDEO_SECONDS`) | **7s** fixed (`STORY_SLIDE_MS`) for **both** image and video in `FeedStoryViewer` / feed page timer |

**Classification:** **Functional parity gap** — videos **8–10s** can be published but the viewer timer can advance before natural end. **Source verified**; **runtime not confirmed** in this package.

### Session snapshot (P3-Feed-007)

Posts + scroll restore; **`feedV2CursorRef` not persisted**. Affects **current chrono pagination** on full remount after paginated feed — severity **medium** (load-more may restart at page 0 cursor). **Inactive rotating path** also loses in-memory rank session. **No fix in 15K** per scope.

---

## Automated test results

**Runner:** `node --experimental-strip-types --test` (primary Feed bundle)

| Result | Count |
|--------|------:|
| **Pass** | **116** |
| **Fail** | **0** |

**Additional (`tsx --test`, path aliases):** `storyAuthorRingState` (2), `storyMediaKind` (2) — **4 pass**.

**Total unique tests executed:** **120** (not summed across duplicate suite names).

**Suites included:** discovery sections, live presentation, suggested traders selection, lifecycle readiness, rotating session, trade/social/reel/engagement presentation, reel media, account type, story viewer/deep link/insights, story editor (dirty, overlay, image layout), feed bootstrap contract + phase 4/5, rotating rank migration contract.

**Note:** Tests importing deep `@/lib/activeStories` graphs require **`tsx --test`**; documented for CI follow-up.

---

## TypeScript & lint

| Check | Feed-relevant | Whole repo |
|-------|---------------|------------|
| `tsc --noEmit` | **No feed path errors** | **Fails** — `ImportPageContent.tsx:260` (+ Psychology, Scorecard, Settings, propFirm) |
| `eslint` feed paths (spot) | Pre-existing hooks warnings on `feedImpressionTracker` | — |

---

## Production build

`npm run build`: **Failed** at TypeScript phase — **same** `ImportPageContent.tsx:260` (`account_number` `undefined`). **Unchanged** from IMP-15J. Feed compilation stage **succeeded** before project-wide `tsc`.

---

## Browser & native RTV

**Not run** — no authenticated session in this environment. No production flags, content, or broadcasts touched.

---

## Appearance / responsive matrix

**Not run** at 390–1920px or Light/Dark/OG. Pass 2 items remain in consolidated backlog below.

---

## Performance & state ownership (source)

Unchanged from [15J](./72-imp-15j-feed-lifecycle-ranking-readiness-report.md): single bootstrap RPC cold load; rail gated; impressions inactive; one clips pager player; no discovery LiveKit.

---

## Consolidated Pass 2 backlog (Feed)

| ID | Item | Type |
|----|------|------|
| P2-Feed-001 | Semantic tokens polish across card types | Cosmetic |
| P2-Feed-004 | Browser RTV: light/dark/OG, sidebar, rail 66rem | Verification |
| P2-Feed-005 | Portaled engagement menu contrast RTV | Verification |
| P2-Feed-002 | `EmptyState` inside `[data-tt-feed-v2]` | Cosmetic |
| P2-Feed-003 | Native filter bar scroll-collapsible | Parity |
| P2-Feed-006 | Story photo bake font metrics | RTV |
| P2-Activity-* | Activity cross-links to feed stories | Related |

**Removed duplicate:** erroneous second `P3-Feed-004` “livestream rail” (delivered in 15I).

---

## Consolidated Pass 3 backlog (Feed)

| ID | Item | Blocker for rank release |
|----|------|---------------------------|
| P3-Feed-001 | `feedRotatingRank` staging + impression RTV | **Yes** |
| P3-Feed-002 | Engagement store consolidation (MF-007) | No |
| P3-Feed-003 | DM-referenced story viewer | No |
| P3-Feed-004 | Story `ContentDraft` (iOS) | No |
| P3-Feed-005 | Live list freshness | No |
| P3-Feed-006 | Dedicated suggested-traders route | No |
| P3-Feed-007 | Session snapshot cursor + rank session | **Yes** (pagination) |
| **P3-Feed-008** | **Story video viewer duration vs 10s create cap** | **Yes** (parity) |

**Carry-forward:** MF-014, staged RPC verification, activation/rollback plan (15J).

---

## Release readiness blockers

1. Unrelated **Import** (and other) **tsc** failures block **full production build**.
2. **No** integrated Feed **browser RTV**.
3. **`feedRotatingRank` / impressions** remain **OFF** on web (by design).
4. **Story 7s / 10s** functional gap.
5. **Ranking parity** vs iOS until staging (P3-Feed-001).

---

## Protected dependency confirmation

No unauthorized changes to native iOS, migrations, RLS, RPCs, flags, ranking/impression semantics, LiveKit/OBS, or global palettes. **15K** edits: web lib/tests/docs only.