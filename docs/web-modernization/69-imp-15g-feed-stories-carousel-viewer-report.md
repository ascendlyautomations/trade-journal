# IMP-15G — Feed Web V2: Stories Carousel & Viewer

**Status:** Implemented — **verification pending (product owner review)**  
**Date:** 2025-12-01  
**Depends on:** [IMP-15B](./63-imp-15b-feed-workspace-implementation-report.md), [IMP-15F](./67-imp-15f-feed-engagement-comments-report.md) (preserve engagement mutation ownership)

---

## Summary

Modernized the web Stories **carousel**, **viewer**, **progress**, **story likes**, **owner insights**, **reply composer**, and **video playback lifecycle** within existing Feed V2 and shared story data contracts. **No** schema, RPC, RLS, realtime publication, or impression changes. Story **creation/editing** remains **IMP-15H**.

---

## Native / web parity matrix

| Capability | Native iOS V1.1 | Web (after 15G) | Notes |
|------------|-----------------|-----------------|-------|
| Active Stories discovery | `rpc_v1_viewer_active_stories` + bar | `useActiveStories` / `fetchFollowingStoriesBarData` | Unchanged data path |
| Viewed / unviewed rings | `authorHasUnviewedStories` | `authorHasUnviewedStories` + `StoryAvatarRing.ringHighlighted` | Session + `viewer_has_seen` |
| Own story first + Add | Yes | Yes | Unchanged affordances |
| Multi-slide per author | Yes | Yes | `preferredStoryEntryIndex` |
| Image / video playback | Signed URL + inline video | `useStorySignedPlaybackUrl` + `StoryVideoMedia` | Generation guard on `play()` |
| Text overlays (read) | Normalized x/y/scale/rotate | `StoryFrame` render | Font metrics RTV → P2 |
| Story likes | Heart in reply row | `toggleStoryLike` + `story_likes` RLS | Notifications via existing API |
| Story replies | DM reply row | `sendStoryReply` | Unchanged contract |
| Owner analytics | `StoryAnalyticsSheet` | `StoryAnalyticsSheet` + `rpc_v1_story_insights` | Owner-only fetch on open |
| Viewer lists | In insights RPC | Parsed in `storyInsights.ts` | No direct `story_views` SELECT |
| Story deletion | Owner overflow | Unchanged `deleteStoryById` | |
| Expiration 24h | `ActiveStorySemantics` | `STORY_WINDOW_MS` | Unchanged |
| Feed entry / cross-author | `feedCarousel` | Feed page catalog + `canGoNextUser` | |
| Profile entry | `profile(author)` | Profile page restricts users nav | Pre-existing wiring preserved |
| DM referenced story | `dmReferencedStory` single story | **Gap** — `/story/[id]` marketing route | P3 / Messages coordination |
| Archived Stories | `storyArchive` | Settings archive routes | Out of 15G scope |
| Progress strip | `StorySlideProgressStrip` | `StorySlideProgressStrip.tsx` | Owner: discrete segments |

---

## Carousel

- `FeedStoriesBar` accepts `storiesByUser` for ring state; V2 row tokens in `feedV2Canvas.css`.
- Own story first; horizontal scroll with contained overscroll; compact labels.
- **No** second discovery request; uses page/session `storiesByUser`.

---

## Viewer

- Immersive backdrop (`.tt-feed-v2-story-viewer`); centered **max ~400px** canvas (not full timeline width).
- Desktop neighbor previews retained; mobile full-height with safe areas.
- Header: progress, profile link, author row keyed by `activeStoryUser` + slide id.
- Visitor: reply composer + heart like; owner: hide reply/like; overflow → insights + delete.
- Auto-advance paused while reply field focused (`onAutoAdvancePausedChange`).

---

## Entry context semantics

| Context | Cross-author | Implementation |
|---------|--------------|----------------|
| Feed carousel | Yes | `feed/page.tsx` user list + navigation flags |
| Profile ring | No | `profile/[id]/page.tsx` `canGoPrevUser/NextUser={false}` |
| DM story | No | **Unsupported** on web dedicated viewer — documented gap |

`lib/storyViewerPresentation.ts` documents `StoryViewerEntryKind` for tests; runtime wiring unchanged on profile/feed.

---

## Playback ownership

- `StoryVideoMedia`: single active slide; `playGeneration` invalidates stale promises; pause on unmount and `document.hidden`.
- Does not alter `MobileWebClipsPager` or Trade Room / LiveKit paths.
- Image timer: shared `STORY_SLIDE_MS` (7000) in `lib/storyViewerPresentation.ts`.

---

## Text overlays

- Read-only render in `StoryFrame` (normalized coordinates, RGBA, scale, rotation, optional background).
- No schema or editor changes (IMP-15H).

---

## Story likes & replies

- **Likes:** `lib/toggleStoryLike.ts` — optimistic toggle, `story_likes` insert/delete, `ensureLikeNotification` for stories (existing `/api/notifications/like`).
- **Replies:** `StoryReplyInput` V2 footer; `sendStoryReply` unchanged; composing pauses slide timer.

---

## Owner analytics

- `StoryAnalyticsSheet` loads `rpc_v1_story_insights` **only** when owner opens insights from overflow.
- Visitors never receive viewer identity lists from client paths added in 15G.

---

## Profile & messaging

- Profile viewer reuses `FeedStoryViewer` with restricted navigation; insights/delete when owner.
- Messages story previews: **no** redesign; DM deep viewer parity remains backlog (**P3-Feed-003** partial).

---

## Privacy & expiration

- Signed playback via existing hooks/RPC; no unrestricted storage URLs in new code.
- Block/demo guards unchanged on replies (`exploreWriteGuard`).

---

## State ownership

| Concern | Owner | 15G change |
|---------|-------|------------|
| `storiesByUser` / session cache | Feed + profile pages | Ring viewed flags still `markStoryViewedInStoriesByUser` |
| View recording | `recordStoryView` RPC | None |
| Story like state | Per-viewer in viewer component | **Not** a global store |
| Feed post likes (15F) | `likesByPost` | **Untouched** |

No new realtime subscriptions or polling.

---

## Protected dependencies

**Not modified:** Supabase migrations, RLS, RPC definitions, `story_likes` publication policy, native iOS, ranking, impressions, feature flags, global palettes, `StoryComposeModal` editor core.

---

## Post–IMP-14G regression correction (2025-12-01)

| Item | Result |
|------|--------|
| `FeedStoriesBar` call sites | **1** — `app/(app)/feed/page.tsx` (Following mode) |
| `storiesByUser` prop | Wired from `useActiveStories` (same map as viewer); **required** prop unchanged |
| Ring semantics | `authorHasUnviewedStories(storiesByUser[id])` per author |
| Extra discovery | **None** |

TypeScript: **no** `feed/page.tsx` / `FeedStoriesBar` errors on project `tsc` after wiring (full `next build` may still fail on unrelated Import/Feed typing outside this fix).

---

## Verification

| Layer | Result |
|-------|--------|
| Unit tests | **Pass** — 15 story libs via `npx tsx --test` (ring, viewer, insights, editor overlay/dirty/media/layout) |
| ESLint (touched files) | **Pass** (0 errors); pre-existing neighbor `<img>` warning unchanged |
| TypeScript | Feed Stories strip **clean**; full project blocked elsewhere |
| Production build | Compile **pass**; `tsc` **failed** Import page at time of 14G (blocker may shift) |
| Authenticated browser RTV | **Not run** — defer integrated regression |

---

## Remaining blockers / deferrals

| ID | Item | Pass |
|----|------|------|
| IMP-15G-RTV-01 | Browser RTV all appearances + desktop sidebar states | Pass 2 |
| IMP-15G-RTV-02 | Video story duration vs fixed 7s timer | P3 |
| P3-Feed-003 | DM-referenced story viewer (`/story/[id]`) | Pass 3 |
| IMP-15H | Story creation, overlay edit, archive UX | Next package |

---

## Deliverables checklist

- [x] Parity matrix (this report)
- [x] Carousel + rings
- [x] Viewer progress, navigation, author chrome
- [x] Likes + replies + owner insights
- [x] Playback lifecycle helper
- [x] Playbook, progress, findings, backlog updates
- [x] **STOP** before IMP-15H

*End of IMP-15G*