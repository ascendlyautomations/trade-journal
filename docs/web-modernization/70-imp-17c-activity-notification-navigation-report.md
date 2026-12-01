# IMP-17C — Activity Notification Navigation & Interactive Actions

**Status:** Implemented — **verification pending (PO review)**  
**Date:** 2025-12-01  
**Route:** `/notifications` (navigation only); `/feed` (story deep-link entry)  
**Authority:** [68-imp-17a](./68-imp-17a-notifications-activity-web-v2-preflight-report.md), [69-imp-17b](./69-imp-17b-activity-workspace-web-v2-report.md)

---

## 1. Summary

| Deliverable | Result |
|-------------|--------|
| Engagement href resolver | `lib/activityNotificationNavigation.ts` — story-first, feed deep links, comment-like `comment` query |
| Story deep links | `lib/storyFeedDeepLink.ts` + Feed effect opens IMP-15G viewer at indexed story |
| Comment targeting | `comment` query on feed URLs; **opens comments panel only** until IMP-15F scroll/highlight |
| Grouped href | `getGroupedNotificationHref` — story likes, story comment groups via `story:` group key |
| Join-request modal | `ActivityV2JoinRequestModal` — semantic V2 surface; stale-id guards on approve/decline |
| Tests | `storyFeedDeepLink.test.ts` (2) + IMP-17B presentation tests (2) |

**Preserved:** grouping, 200-row fetch, read-state, RT, `backendV2.activity` OFF, no dropdown, no new stores.

---

## 2. Navigation matrix (native parity targets)

| Notification surface | Identity fields | Web destination (after 17C) | Actions |
|----------------------|-----------------|------------------------------|---------|
| Like (post/trade/reel/achievement) | `*_id` / `post_id` | `/feed?{kind}=id` | Navigate |
| Like (story) | `story_id` | `/feed?story=&storyOwner=` → viewer | Navigate |
| Like (comment) | `comment_id` + content id | `/feed?…&comments=1&comment=` | Navigate; highlight **deferred** |
| Comment group | content ids or `story:key` | Same as like engagement + `comments=1` | Navigate |
| Follow / follow request | `sender_id` | `profilePath` / `?followers=1` | Navigate |
| Room message / mention | `content` JSON slug | `/community?room=&section=&message=` | Navigate |
| Join request | `join_request_id` | `/notifications?joinRequest=` + modal | Approve / decline API |
| Join accepted | room slug | `/community?room=` | Navigate |
| Trading report / affiliate | content metadata | Existing dedicated hrefs | Navigate |
| Room live | slug / `room_id` | `/community` + `live=1` | Navigate (no auto-join) |

Unavailable content: story missing from active catalog → remain on Feed (no fallback profile). Feed content deep link unchanged unavailable handling via `fetchFeedDeepLinkContent`.

---

## 3. Story deep link (IMP-17A-003)

- **Before:** `story_id` on like groups ignored; href fell through to `/feed`.
- **After:** `buildStoryFeedDeepLinkHref` → Feed parses `story` / `storyOwner`, locates story in `storiesByUser`, calls existing `setActiveStoryUser` + `setCurrentStoryIndex`.
- **Expired / missing:** effect marks handled; does not open full catalog or bypass 24h window.
- **Coordination:** Reuses IMP-15G viewer only; no new player route.

---

## 4. Comment / reply targeting (IMP-17A-004)

- **URL contract:** optional `comment=` when `comments=1` (comment-like notifications).
- **Feed runtime:** still sets `openCommentsRef` only — **no scroll-to-comment** (IMP-15F gap).
- **Comment groups:** no per-row `comment_id` in grouping contract → `comments=1` only (documented).

---

## 5. Interactive actions

| Action | Handler | 17C changes |
|--------|---------|-------------|
| Join approve/decline | `POST /api/trade-room-join-requests/*` | Pending-only guard; capture `requestId` at submit; ignore stale URL after navigation |
| Dismiss / mark read | unchanged page handlers | — |
| Follow request panel | `FollowRequestsPanel` | unchanged |

Clear-all confirm modal: **legacy styling** (IMP-17B-03 partial).

---

## 6. Nested click isolation

- Desktop row: avatar/username links use `stopPropagation` (`ProfileAvatarLink`); dismiss/expand stop propagation.
- Row navigation via dedicated buttons (`ActivityV2RowBody`), not whole-row click on interactive controls.

---

## 7. Security & privacy

- Notification metadata used only for href construction; no service-role or trade-table probes added.
- Join actions require existing API auth; client guards do not replace server checks.
- Story owner id is recipient (`owner.id`) for likes on own stories.

---

## 8. Files touched

| File | Role |
|------|------|
| `lib/activityNotificationNavigation.ts` | Engagement href resolution |
| `lib/storyFeedDeepLink.ts` | Story query build/parse/catalog helpers |
| `lib/notificationsDisplay.ts` | Wired grouped + list hrefs to resolver |
| `lib/feedDeepLink.ts` | Optional `comment` query |
| `app/(app)/feed/page.tsx` | Story deep-link effect; clear params |
| `app/components/activity/ActivityV2JoinRequestModal.tsx` | V2 join modal |
| `app/components/activity/activityV2Canvas.css` | Modal button tokens |
| `app/notifications/page.tsx` | Join modal swap + stale guards |
| `lib/storyFeedDeepLink.test.ts` | Unit tests |

---

## 9. Verification

| Check | Result |
|-------|--------|
| `node --test lib/storyFeedDeepLink.test.ts` | **Pass** (2) |
| `node --test lib/activityV2Presentation.test.ts` | **Pass** (2) |
| `tsc` touched paths | **Pass** (no new errors in activity/feed notification files) |
| `npm run build` | **Not run** — concurrent build lock |
| Browser RTV (story like, comment like, join modal, themes) | **Not run** — PO |
| Authenticated cross-platform notification RTV | **Not run** |

---

## 10. Remaining — IMP-17D

- Authoritative unread badge vs grouped page count (IMP-17A-006).
- Consolidate Navbar + `useAppNavBadges` (IMP-17A-010).
- Clear-all modal V2 tokens (IMP-17B-03 remainder).

### Dependencies (other IMPs)

| IMP | Contract | Fallback |
|-----|----------|----------|
| IMP-15F | Scroll/highlight `comment` query | Comments panel open only |
| IMP-15G | Story viewer context | Feed bar catalog + index open |

---

## 11. Protected dependencies

Confirmed unchanged: native iOS, schemas/RLS/RPC, notification producers/persistence, grouping, read-state contracts, flags, push, LiveKit/OBS, global palettes.

**Stop gate:** PO review before IMP-17D.