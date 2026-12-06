# S2-003 — Stories and Clips backend implementation report

**Date:** 2026-12-04  
**Staging:** `vasclfbyzwlhngbiwiaq` (production blocked; closure verify **pass**)  
**Scope:** Story retrieval hardening, viewer entry contexts, signed-media cache, DM-referenced viewer, clip tab engagement dedupe — **no** Phase 1 presentation changes, **no** migrations, **no** messaging BFF/RPC edits, **no** native iOS / production / Vercel changes.

---

## 1. Stories architecture — before → after

| Layer | Before | After S2-003 |
|-------|--------|--------------|
| Catalog load | `useActiveStories` → `fetchActiveStoriesForUserIds` often full `stories` `IN` query or `rpc_v1_viewer_active_stories` for large author sets | **Bounded path** for ≤12 authors: `stories` select + expiration filter + `enrichActiveStoriesWithViewerSeen`; feed carousel sets `preferFollowingCatalog` → RPC catalog scoped to bar author IDs |
| Profile ring | Same hook, unscoped fetch | Single-author bounded fetch (no full following catalog) |
| DM story open | Navigate `/story/[id]` (catalog-dependent) | **`DmReferencedStoryViewer`** overlay: `loadDmReferencedStory` → `rpc_v1_story_dm_media_access` / `rpc_v1_story_for_viewer` only |
| Viewer navigation | Implicit cross-author everywhere | **`StoryViewerEntryKind`** gates cross-author advancement (`feedCarousel` only) |
| Signed playback | Per-mount `createSignedUrl` | **`getStorySignedMediaUrlCached`** — keyed by storage path, in-flight dedupe, refresh buffer, cleared on logout |
| Mutations | Local `storiesByUser` patches | Story delete on feed also **`invalidateBackendV2SocialCaches`** (S2-005 hub) |

## 2. Clips architecture — before → after

| Layer | Before | After S2-003 |
|-------|--------|--------------|
| Profile reels list | `profileTabRpcEligible()` → `rpc_v1_profile_tab_reels` then **`loadReelEngagementMaps`** REST fan-out for likes | Tab RPC `engagement` → `tradeSocialCache`; profile grid uses **`reelLikeMetaFromTradeSocialCache`** (no duplicate like queries) |
| Feed clips | Unchanged (S2-001 feed bootstrap `engagement`) | Unchanged |
| Linked trades | Existing reel/trade card metadata + `sanitizeTradesForViewer` on profile trades tab | Unchanged — no broadening of trade fields on clip rows |

## 3. RPCs and backend contracts reused

| RPC / contract | Use |
|----------------|-----|
| `rpc_v1_viewer_active_stories` | Feed following story bar when `preferFollowingCatalog` or author count > 12 |
| `rpc_v1_story_record_view` | View recording (existing `recordStoryView`) — not on prefetch |
| `rpc_v1_story_for_viewer` | DM / single-story fallback row |
| `rpc_v1_story_dm_media_access` | DM-referenced media authorization |
| `rpc_v1_story_insights` | Owner analytics sheet (on demand — unchanged) |
| `rpc_v1_owner_story_archive` | Archive entry (unchanged) |
| `rpc_v1_profile_tab_reels` | Profile reels tab + engagement envelope |
| `rpc_v1_feed_bootstrap` | Feed clips/reels + engagement (S2-001) |
| Storage `stories` bucket | `resolveStoryStoragePath` + signed URLs (unchanged policy) |

**No new RPCs or migrations.**

## 4. Story viewer entry context parity

| Context | `entryKind` | Cross-author | Catalog scope |
|---------|-------------|--------------|---------------|
| Feed carousel | `feedCarousel` | Yes | Following RPC scoped to bar IDs |
| Profile | `profile` | No | Bounded author fetch (profile user only) |
| DM reference | `dmReferencedStory` | No | Single story via DM access RPC |
| Owner archive | `storyArchive` | No | Existing archive path |

Helpers: `lib/storyViewerPresentation.ts`, `app/components/feed/FeedStoryViewer.tsx`.

## 5. Story engagement and analytics

- **Likes / views:** Existing `toggleStoryLike`, `recordStoryView`, session viewed rings — unchanged wiring; bounded fetch hydrates `viewer_has_seen` via `story_views` when not on RPC path.
- **Analytics:** Owner-only `StoryAnalyticsSheet` + `rpc_v1_story_insights` — not eagerly loaded; no change in S2-003.
- **Prefetch:** Views are not recorded for stories only present in prefetch buffers (viewer recording still on display path).

## 6. Story reply and messaging integration

- **Batch 3 handoff:** Messages thread opens shared stories via **in-thread overlay** (`app/(app)/messages/[id]/page.tsx` → `DmReferencedStoryViewer`). **No** changes to `rpc_v2_messaging_bootstrap`, message payload schema, or thread BFF. Messaging agent retains ownership of notification/realtime thread state; this package only consumes existing story reference IDs in UI.
- **Expired / deleted:** DM loader returns `ok: false`; viewer shows unavailable state without loading following catalog.

## 7. Media and storage handling

- `lib/storySignedMediaCache.ts` — user-session scoped in-memory cache; `clearStorySignedMediaCache()` on logout (`UserProfileProvider`).
- `lib/useStorySignedPlaybackUrl.ts` routes through cached signer.
- Private bucket remains private; paths resolved via `storage_path` / public URL marker parsing (`storyStoragePath.ts`).

## 8. Linked trade and clip correctness

- No new clip↔trade joins in this package.
- Profile/tab sanitization and feed linked-trade badges remain as S2-002 / feed helpers; **no** exposure of private trade fields through clip metadata changes.

## 9. Cache and mutation propagation

| Event | Invalidation |
|-------|----------------|
| Story delete (feed) | `removeStoryFromStoriesByUser` + `invalidateBackendV2SocialCaches` |
| Logout | Story signed-media cache clear (plus S2-001 messaging/feed clears) |
| Follow/unfollow | S2-005 hub (unchanged) |
| Story expiration | `filterActiveStories` + `activeStoryCreatedAfterISO()` on queries |

## 10. Security verification

**Automated staging (`npm run staging:s2-003-verify`):** project ref locked to `vasclfbyzwlhngbiwiaq`; story RPCs respond for authenticated primary fixture; negative UUID probes for record-view / for-viewer / DM access; `rpc_v1_profile_tab_reels` returns bounded payload.

**Not fixture-backed on staging:** multi-author story rings, blocked-user story boundaries, owner analytics ACL — require WP-000E story/clip fixture expansion (§13).

**Policy:** No service-role bypass added for app reads.

## 11. Performance measurements

| Path | Before (typical) | After (expected) | Notes |
|------|------------------|------------------|-------|
| Profile story ring | `stories` IN 1 author | Same bounded select + seen enrich | Avoids following RPC on profile |
| Feed story bar | RPC or wide `IN` | RPC scoped when `preferFollowingCatalog` | Matches native catalog ordering source |
| DM story open | Route + catalog hunt | 1–2 story RPCs | No catalog fan-out |
| Signed URL | N× sign per remount | Cache hit + in-flight dedupe | Browser RTV not run in CI |
| Profile reels likes | Tab RPC + REST likes | Tab RPC only for like meta | Comments loaded when legacy path or reel detail realtime |

**CI:** No browser network baselines captured — distinguish from `staging:s2-003-verify` RPC timings (~100–220 ms probes).

## 12. Feature flags

No new flags.

| Flag | Stories / clips |
|------|-----------------|
| `NEXT_PUBLIC_BACKEND_V2_FEED=1` | Feed stories + clips bootstrap |
| `NEXT_PUBLIC_BACKEND_V2_PROFILE=1` | Profile tab reels RPC + engagement cache path |

## 13. Migrations and fixture expansion

**Migrations:** None required on staging (RPCs present).

**Fixture expansion request (WP-000E, PO approval):** persistent rows for multiple story authors, viewed/unviewed, image/video, expired story, likes, DM story reference, profile reels with linked public/private trades, and deleted/orphan clip-trade links — for RTV of rings, analytics, and privacy probes.

## 14. Automated test and build results

| Check | Result |
|-------|--------|
| `npm run test:s2-003-stories` | **Pass** (7 tests) |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |
| `npm run staging:p2-001-closure` | **Pass** |
| `npm run staging:s2-001-verify` | **Pass** |
| `npm run staging:s2-003-verify` | **Pass** |

**Not re-run in this pass:** full `test:backend-v2` matrix, integrated browser story viewer RTV, journal package regressions (no journal code touched).

## 15. Batch 3 integration handoffs

1. **Messaging:** Story reference tap → `DmReferencedStoryViewer` overlay; do not revert to `/story/[id]` without coordinating catalog requirements.
2. **Notifications:** Story reply push/in-app routing unchanged — Batch 3 owns thread insertion semantics.
3. **Protected RPCs:** None modified in this package.

## 16. Remaining runtime verification

- Browser: feed carousel cross-author order, profile isolation, DM overlay on expired story, story like rollback, owner analytics sheet, profile reels comment thread open (legacy comment fetch on detail).
- Cross-platform: web-created vs native overlay render (IMP-15H / IMP-15G-05 timer still **open**).
- Staging content-backed security matrix after fixture expansion.

## 17. S2-004 readiness

Explore/leaderboard bootstrap (S2-004) is independent. Stories/clips no longer block S2-004; integrated social RTV (S2-005) should include story ring updates after follow/block once fixtures exist.

**Open product/engineering gaps (not S2-003 blockers):** IMP-15G-05 video duration timer; IMP-17E-003 activity deep link when story off-catalog; full engagement REST retirement on profile posts tab.

---

*End of S2-003*