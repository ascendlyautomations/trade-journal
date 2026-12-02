# IMP-15I — Feed Web V2: Discovery & Livestreams

**Status:** Implemented — **verification pending (product owner review)**  
**Date:** 2025-12-01  
**Depends on:** [IMP-15B](./63-imp-15b-feed-workspace-implementation-report.md), IMP-10 Trade Rooms broadcast viewer, [IMP-08 Explore](./37-imp-08a-explore-web-v2-report.md)

---

## Summary

Added **Live Now** to the desktop Feed discovery rail using the **existing** Explore live-trader API. Reordered rail to **Live → Suggested Traders → Popular Rooms**, tightened empty/error presentation, and preserved IMP-15B fetch gating. **No** LiveKit connections, players, polling, realtime, or backend changes.

---

## Native / web discovery capability matrix

| Capability | Native iOS | Web (after 15I) | Data path |
|------------|------------|-----------------|-----------|
| Suggested traders | Explore / Feed directory | Feed rail | `profiles` REST + `selectSuggestedTraders` |
| Popular rooms | Explore bootstrap / rooms | Feed rail | `fetchPopularTradeRooms` |
| Active broadcasts | Explore live section | Feed rail **Live Now** | `GET /api/explore/live-traders` → `listExploreLiveTradersNow` |
| Viewer counts | When LiveKit configured | Same API field when present | Optional; not fabricated |
| Preview thumbnails | Card layout | **Text-first** compact rows | No preview URL in contract |
| Follow action | `FollowButton` semantics | Unchanged `FollowButton` | Page `followingIds` |
| Room join | Trade room routes | `tradeRoomSharePath` / `buildTradeRoomHref` | Unchanged |
| Mobile feed rail | Not desktop rail | **Hidden** (container gate) | Explore + Community entry |

---

## Rail presentation

| Section | Limit | View All | Empty behavior |
|---------|-------|----------|----------------|
| Live Now | 4 | `/explore` | Section omitted |
| Suggested Traders | 6 | `/explore` | Section omitted |
| Popular Rooms | 4 | `/community` | Section omitted |

Scoped tokens: existing `tt-feed-v2-rail-*`; new `tt-feed-v2-rail-live-badge`.

---

## Broadcast discovery authorization

- Server: `isExploreDiscoverableLiveBroadcastRow` — public visibility, non-private room, active `ended_at IS NULL`.
- Client: no extra queries; no token/credential exposure.
- Navigation opens **authorized** IMP-10 viewer routes with `live=1`.

---

## Preview & playback lifecycle

- Discovery cards are **static** (avatar + text).
- **No** `<video>`, LiveKit, OBS, or autoplay on the rail.
- Single deferred fetch per section when `discoveryActive` is true.

---

## Freshness

- Lists reflect API response at load time; **no** per-card refresh or new realtime channel.
- Stale “live” after session end — **Pass 3** limitation (same as Explore home); document only.

---

## State ownership

| Store / hook | Owner | 15I change |
|--------------|-------|------------|
| `followingIds` | `feed/page.tsx` | None |
| Suggested pool | `FeedSuggestedTraders` local state | Error flag on fetch failure |
| Popular rooms | `FeedPopularRooms` local state | Token styling only |
| Live list | `FeedLiveNow` local state | **New** component |
| `discoveryRailEligible` | `useFeedDiscoveryRailEligible` | Unchanged |

---

## Mobile

- Rail not rendered below **1044px** column width (IMP-15B).
- No new mobile feed sections (per package scope).

---

## Protected dependencies

**Not modified:** LiveKit/OBS infra, `room_live_broadcasts` schema, RLS, ranking, impressions, Explore page layout, Trade Room viewer.

---

## Verification

| Layer | Result |
|-------|--------|
| Unit tests | **Pass** — `feedDiscoverySections`, `feedLiveNowPresentation`, `feedSuggestedTraders` (7 tests) |
| Browser / build | **Not run** |

---

## Carry-forward (15G / 15H)

Unchanged open items: DM story viewer, 7s video viewer timer, overlay RTV, `ContentDraft` saves.

---

## Remaining blockers

| ID | Item | Pass |
|----|------|------|
| IMP-15I-RTV-01 | Authenticated rail + live navigation RTV | Pass 2 |
| P3-Feed-005 | Broadcast list cross-session freshness (shared with Explore) | Pass 3 |
| P3-Feed-006 | Dedicated web “Suggested Traders” route (iOS stack push) | Pass 3 |

**STOP** before IMP-15J.

*End of IMP-15I*