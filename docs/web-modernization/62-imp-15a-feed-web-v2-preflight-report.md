# IMP-15A — Feed & Social Content Web V2 Comprehensive Preflight Audit

**Status:** Investigation complete — **awaiting product owner approval before implementation**  
**Date:** 2025-12-01  
**Scope:** Read-only static source analysis + cross-reference of modernization audits (re-verified against current tree). **No authenticated/runtime verification** unless labeled **RTV**.  
**Authority:** Shipping native iOS V1.1 under `native-ios/TradeTraxs/TradeTraxs/Features/Feed/` is the reference for functionality, permissions, and information hierarchy.

**Preserved constraint:** Do not implement changes, enable feature flags, modify RPCs/RLS/impression contracts, or touch production data during this audit. Documentation-only deliverable.

---

## Executive summary (for PO)

| Topic | Finding |
|-------|---------|
| **Web V2 status** | Feed remains **legacy Pass 0** — `app/(app)/feed/page.tsx` **3,844 LOC monolith** (**MF-023**). Sidebar audit marks Feed **“Not started”** for IMP-05/15 modernization. Shell tokens (IMP-01) apply; **no Feed-scoped semantic V2 canvas** (`tt-phase1-dark`, hardcoded `text-white` at page root). |
| **Data path** | `backendV2.feed` **ON** (default) → `rpc_v1_feed_bootstrap` + engagement embed. **`feedRotatingRank` OFF** (web) vs **ON** (iOS production) → web uses **chrono v1 ranking**; v2 path wired but inactive (**MF-014**, parity **P-09**). |
| **Impressions** | Recorder + tracker implemented; **gated OFF** unless `feedRotatingRank` or `profileInsights` enabled — with defaults, **web records no feed impressions** while iOS records when rank ON. Contract: **2s dwell**, ≥50% visible (trades also ≥240px). **Not prefetched rows.** |
| **Engagement** | Timeline likes/comments/counts live in **page-local maps** + bootstrap embeds + five **following-only** RT INSERT channels — **no central engagement store** (**MF-007**, **SM-020**). Vault uses `vaultRefFromFeedItem` + `PostInteractionsEngagement`. |
| **Stories** | Carousel + viewer exist; **story likes + owner analytics sheet missing** on web viewer (native `StoryAnalyticsSheet`). **`/story/[id]`** is marketing fallback, not `dmReferencedStory` viewer (**Messages IMP-06A** debt). Text overlays **render** in `StoryFrame` (position/scale/rotate) — **RTV** parity vs native `StoryTextOverlayLayout`. |
| **Clips** | Desktop: `FeedReelCard` in timeline. Mobile web: **`MobileWebClipsPager`** immersive mode — separate playback; impressions **not wired** to pager (**IMP-15A-012**). No unified `FeedVideoPlaybackCoordinator` equivalent. |
| **Discovery** | Desktop right rail (≥1280px): **Suggested traders + Popular Trade Rooms** only — **no active livestream discovery** on Feed (**IMP-10** contracts live in Rooms routes). |
| **Privacy** | Block list filters cached rows client-side; bootstrap RPC is server-authoritative. **No confirmed P0 leakage** from source review — several **RTV** areas (linked-trade hydration, guest deep links, cached sessions). |
| **Performance** | Audit 04: Feed cold nav **NOT RUN**; historical HAR: bootstrap **~8.58s**. Monolith + dual mobile/desktop subtrees suspected render cost (**RTV-12**). |
| **Recommended layout** | **Option C — Adaptive balanced Feed** (720px primary timeline + optional discovery rail ≥1280px; stories/filters above timeline). |
| **Recommended sequence** | **15B** workspace → **15C** trade cards → **15D** posts/achievements → **15E** clips → **15F** engagement → **15G/H** stories → **15I** discovery/live → **15J** lifecycle/ranking readiness → **15K** regression. **Ranking rollout (`feedRotatingRank`) = separate PO + staging gate.** |

---

## Preparation — documents re-read & reverified

| Document | Used for | Accurate? |
|----------|----------|-----------|
| [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md) | Pass 1 scope, story boundary, vault/media lessons | Yes |
| [11-web-v2-design-system](./11-web-v2-design-system.md) | Semantic tokens | Yes — Feed not migrated |
| [01-application-inventory](./01-application-inventory.md) | Routes, 720px column | Yes |
| [02-ios-web-parity](./02-ios-web-parity.md) | Feed/stories parity rows | Yes |
| [03-data-architecture](./03-data-architecture.md), [03-rpc-inventory](./03-rpc-inventory.md), [03-flag-readiness](./03-flag-readiness.md) | RPC + flags | Yes |
| [04-performance-baseline](./04-performance-baseline.md), [04-runtime-verification](./04-runtime-verification.md) | RTV status | Yes — Feed blocked |
| [05-component-inventory](./05-component-inventory.md), [05-ui-ux-responsive](./05-ui-ux-responsive.md) | Layout | Yes |
| [06-state-ownership](./06-state-ownership.md), [06-mutation-impact-matrix](./06-mutation-impact-matrix.md), [06-realtime-inventory](./06-realtime-inventory.md) | ST/SM/RT | Yes |
| [07-protected-dependency-registry](./07-protected-dependency-registry.md), [07-ios-regression-checklist](./07-ios-regression-checklist.md) | Protected deps | Yes |
| [08-master-findings-register](./08-master-findings-register.md) | MF-007, 014, 023, 008 | Yes |
| [22-web-v2-refinement-backlog](./22-web-v2-refinement-backlog.md) | Cross-check | Partial |
| [09-implementation-progress](./09-implementation-progress.md) | Completed IMPs | Yes |
| IMP-01 (shell), IMP-06A–07 (messages), IMP-08A/B (explore/leaderboard), IMP-09A (create), IMP-10A–H (rooms/live), IMP-11A (vault), IMP-12C (achievements), IMP-14A (profile preflight) | Reuse / deps | Referenced |

**Flags verified (`lib/backendV2/flags.ts`):** `feed` **ON**, `feedRotatingRank` **OFF**, `profileInsights` **OFF**. iOS `BackendV2FeatureFlags.productionShippedFlags` includes `feedRotatingRank` **ON**.

---

## 1. Complete route and component inventory

| Route | Auth | Entry points | Primary UI | Data | Flags | Native | Back / nav | Web V2 status |
|-------|------|--------------|------------|------|-------|--------|------------|---------------|
| `/feed` | Client session for full timeline; guests see empty + deep-link preview | Sidebar “Feed”, mobile tab, post-login default, deep links | `feed/page.tsx` + `PlatformFeedHeader`, `FeedPostList` / `MobileWebClipsPager`, `FeedStoriesBar`, modals | `feedBootstrapRepository`, `useActiveStories`, page REST fallbacks | `feed` ON; `feedRotatingRank` OFF | `FeedHomeView` + `FeedScreenViewModel` | Browser history | **Not started** |
| `/post/[id]` | Redirect | External share | Server redirect | — | — | Deep link | → `/feed?post=` | Redirect only |
| `/reel/[id]` | Redirect | External share | Server redirect | — | — | Reel open | → `/feed?reel=` | Redirect only |
| `/story/[id]` | Public | DM fallback link | Minimal page → link `/feed` | — | — | `dmReferencedStory` | Not in-feed viewer | **Gap** vs DM |
| `/create/post`, `/create/story`, `/create/clip` | Auth required | Global Create, Feed compose | Create pages; `StoryComposeModal` on feed | Compose APIs | — | Create tab flows | `backHref=/feed` | Chrome only (IMP-09A) |
| `/trade/[id]` | Optional | Trade card modal navigation | Trade detail page | trade detail loaders | `tradeDetail` OFF | Trade detail push | Standard | Partial |
| `/profile/[id]` | Optional | Author header | Profile monolith | Mixed | `profile` OFF | Profile | History | IMP-14A separate |
| `/community`, room broadcast | Auth | Room cards, rail | IMP-10 workspace | Room bootstrap | `rooms` OFF | Trade Rooms | IMP-10 | Adjacent |
| Guest deep link on `/feed` | Guest | `?post|trade|reel|achievement` + `comments=1` | `fetchFeedDeepLinkContent` + modal | Per-kind REST | — | Sign-in gate | Clears params on open | Partial |

**Query params (`lib/feedDeepLink.ts`):** `reel` > `achievement` > `trade` > `post`; `comments=1` opens comments.

**Shared implementation:** Single `feed/page.tsx` for mobile web and desktop — CSS split (`MobileWebViewport` / `DesktopWebViewport`); **same loaders**; dual UI trees may both mount (**RTV** render cost).

**Duplication:** Feed-specific create (`StoryComposeModal`, reel composer) vs global Create (IMP-09A) — contextual, not redundant for stories on Following scope.

### Component map (`app/components/feed/` — 41 files)

| Component | Role |
|-----------|------|
| `FeedPostList` | Timeline router by `feedKind` |
| `FeedPostCard` | Trade feed post |
| `FeedProfilePostCard` | Profile/wall post, room share |
| `FeedAchievementPostCard` | Achievement post wrapper |
| `FeedReelCard` | Desktop clip card |
| `FeedPostOverlays` | Modal router |
| `FeedPostDetailModal` / `FeedProfilePostDetailModal` / `FeedReelDetailModal` | Detail surfaces |
| `FeedStoryViewer` | Full-screen viewer |
| `StoryComposeModal` | In-feed story upload |
| `FeedStoriesBar` | Following stories strip |
| `FeedContentToggle` + `FeedContentFilterSwipeSurface` | Content filters |
| `FeedModeToggle` / platform header | Global vs Following |
| `FeedRightRail` | Suggested traders + popular rooms |
| `FeedCommentsSection` + composer/item/list | Comments |
| `feedPostHelpers.ts` | Types, SELECTs, normalizers, dedupe |

**Mobile-only:** `app/components/mobile/feed/MobileWebClipsPager.tsx`, `lib/mobileWebClips.ts` store.

---

## 2. Native / web functionality parity matrix (confirmed)

| Feature | Native | Web | Class |
|---------|--------|-----|-------|
| Scope: Global / Following | `FeedScope` | `mode` state | Equivalent |
| Content filters (all/trades/clips/posts/achievements) | Server + client visibility | Server `p_content_filter` + client block filter | Equivalent |
| Feed bootstrap RPC | v1/v2 by flag | v1 default | Partial (rank) |
| Rotating rank + impressions | ON, session store, flush-before-rank | Wired, **flag OFF**, impressions **no-op** | **Missing** rank behavior |
| Pull-to-refresh | Native PTR | `NativeIosPullToRefresh` + `loadPosts(0,{forceRefresh})` | Partial |
| Infinite scroll / load more | Rank/scan cursors | v1 cursor + legacy page merge when flag OFF path | Partial |
| Disk/session cache | `FeedPersistedCacheCoordinator`, filter-scoped | `feedSessionCache.ts` in-tab only | Partial |
| Trade cards | `FeedItemRow` trade | `FeedPostCard` | Partial appearance |
| Clips inline + pager | `FeedVideoPlaybackCoordinator` | Desktop card + mobile pager | Partial |
| Stories carousel | Following only | Following only | Equivalent scope |
| Story viewer contexts | feed/profile/dm/archive | feed + profile (`FeedStoryViewer`); **not dmReferenced** | Partial |
| Story likes | `EngagementStore` + UI | **No web UI** | **Missing** |
| Story analytics | `StoryAnalyticsSheet` | **None on web** | **Missing** |
| Story replies | DM `storyReply` | `StoryReplyInput` + `sendStoryReply` | Partial **RTV** |
| Text overlay stories | Native layout metrics | `StoryFrame` CSS transform | Partial **RTV** |
| Live discovery on Feed | Native explore/rooms surfacing | Rooms list in rail only | **Missing** live |
| Blocked users | `FeedBlockedAuthorsFilter` | `blockedPeersClient` filter on `posts` | Partial **RTV** cache |
| Copy-trade dedupe | `CopyTradeFeedDedupe` | Shared libs in bootstrap path | **RTV** |
| Vault save | Context menu | `PostInteractionsEngagement` | Equivalent |
| Right rail suggestions | Native discovery modules | `FeedSuggestedTraders`, `FeedPopularRooms` | Partial |
| Filter bar hide on scroll | `FeedFilterBarScrollCoordinator` | Not implemented | **Missing** |
| Global mode realtime inserts | Repair surfaces | **No INSERT listeners** (bootstrap only) | Intentional? |

**Highest-value native gaps for web:** (1) **Rotating rank + impression-backed discovery**, (2) **unified clip playback coordinator**, (3) **story likes + analytics**, (4) **dmReferencedStory viewer**, (5) **Filter bar scroll behavior**.

---

## 3. Feed ranking and rotating content architecture

| Artifact | Verified signature / location |
|----------|------------------------------|
| `feed_content_impressions` | Migration `20261126001500_feed_content_impressions.sql` |
| `rpc_v1_feed_bootstrap` | `p_scope`, `p_content_filter`, `p_limit`, `p_cursor` — `feedBootstrapRepository.ts` |
| `rpc_v2_feed_bootstrap` | 7-arg: scope, filter, limit, cursor + `p_session_seed`, `p_rank_frozen_at`, `p_scan_cursor` |
| `rpc_v1_feed_record_impressions` | `{ p_items: [{ content_kind, content_id, surface? }] }` |
| Web session | `lib/feedRotatingSession.ts` — in-memory Map, `RANK_FROZEN_SKEW_AFTER_IMPRESSION_FLUSH_MS = 3000` |
| iOS session | `FeedRotatingSessionStore.swift` — per viewer/scope/filter |
| Feature flag | `backendV2.feedRotatingRank` — web **default false**, iOS production **true** |

**Which path runs today**

| Platform | Initial load | Pagination | Impressions |
|----------|--------------|------------|-------------|
| Web (default) | `rpc_v1_feed_bootstrap` | v1 cursor | **Disabled** (`recordsCreatorContentViewsEnabled` false) |
| Web (flag ON) | `rpc_v2_feed_bootstrap` if session present | Rank cursor vs `scanCursor` via `isFeedRankCursor` | Enabled when rank or profileInsights ON |
| iOS (prod) | v2 when flag ON | Same contract | Enabled via `FeedImpressionCoordinator` |

**Behavior (from code + migrations, not runtime):**

- Previously viewed content: v2 uses `feed_content_impressions` + repeat-exposure snapshots (migrations `20261129130000+`).
- Refresh: web `forceRefresh` → `flushFeedImpressionQueue` then `beginFeedRotatingSession({ forceNew: true })` with skew.
- v2 failure → fallback v1, `rotatingRankFallback: true`, session marked v1.
- Following filter: separate session keys per `userId|scope|contentFilter`.
- Blocked/private: server bootstrap + client `isAuthorBlocked` on cached rows.
- Duplicate prevention: `dedupeFeedItems` / merge helpers in `feedPostHelpers.ts` + append guards in `loadPosts`.

**Repeated content on web:** With **v1 chrono only**, users can see **stable chronological ordering** — not the iOS “rotating” re-exposure. Enabling v2 without impressions (current default) would rank without view history — **do not enable flag without full WP-060 staging**.

**Readiness for web adoption of rotating rank**

1. PO approval + staging `NEXT_PUBLIC_BACKEND_V2_FEED_ROTATING_RANK=1`.
2. Verify migrations deployed (`feed_rotating_rank_*` verification SQL).
3. Confirm impression recorder active (requires rank or profileInsights).
4. RTV-09: order differs v1 vs v2; pagination soak; filter switch stale-response tests.
5. No duplicate impression algorithm changes.

---

## 4. Feed filters and discovery

| Filter | Server param | Client-only? | Pagination reset | Empty state |
|--------|--------------|--------------|------------------|-------------|
| Global / Following | `p_scope` | — | New load on mode change | Distinct copy in page |
| All | `all` | Hides own posts (viewer) | `loadPosts(0)` on change | Per-filter strings |
| Trades | `trades` | — | Same | Same |
| Posts | `posts` | — | Same | Same |
| Clips/Reels | `reels` | Mobile immersive UI | Same | Same |
| Achievements | `achievements` | — | Same | Same |

**Server-side filtering** on complete eligible set (bootstrap RPC), not client-only on loaded rows. **Session cache** keyed `userId:mode:contentType` (`lib/feedSessionCache.ts`) — rapid filter switch may show cached slice until network returns — **IMP-15A-008** stale risk **RTV**.

**Recommended desktop filter hierarchy:** Primary row — **Global | Following** (platform toggle). Secondary chips — **All · Trades · Clips · Posts · Achievements** (existing order, native-aligned: Clips before Posts on iOS UI).

---

## 5. Content classification and identity

| Feed kind | Source / identity | Normalizer | Engagement target | Vault ref | Detail destination |
|-----------|-------------------|------------|-------------------|-----------|-------------------|
| Trade | `posts` (+ `trades` join) — id = **post id** | `normalizeTradeFeedItem` | Like/comment on **post id** (`feed_post`) | `feed_post` | `FeedPostDetailModal` → trade |
| Profile post | `profile_posts` | `normalizeProfileFeedItem` | post id | `profile_post` | Profile post modal |
| Achievement | `achievement_posts` + achievement row | `normalizeAchievementFeedItem` | achievement post id | `achievement` id | Achievement modal |
| Reel | `reels` | `normalizeReelFeedItem` | reel id | `reel` | Reel modal / pager |
| Room share | Attachment on profile post | `FeedRoomShareCard` | profile post | `profile_post` | Room link |

**RPC kind mapping (`feedItemV1ToFeedItem`):** `trade_card`/`post` → trade; `profile_post` → profile; `achievement_post` → achievement; `reel` → reel.

**Duplicate representations:** Same trade may appear as **trade post** and indirectly via **shared post** — server bootstrap should dedupe; client `dedupeFeedItems`. Copy-traded trades: `copyTradePresentation.ts` / iOS `CopyTradeFeedDedupe` — **RTV**.

**Vault lesson (IMP-11A):** Store ref `feed_post` for trades; presentation distinguishes trade stats vs generic post — apply same classification rules on Feed cards as Vault IMP-11A.2.

---

## 6. Feed trade cards audit

**Web (`FeedPostCard` + helpers):** Author via `FeedPostHeader`; symbol/direction/P&L/R:R/points from post + `postTradeJoin`; account type badges via `normalizeFeedAccountType` / `formatPublicAccountTypeLabel`; copy-trade via `isCopyTradedMode`; screenshot `FeedPostScreenshot` / `postImageSrc`; attached reel `postAttachedReel` + `ViewReelBadge`; engagement `FeedPostActions` → `PostInteractionsEngagement`; moderation `FeedPostModerationMenu`.

**Shared components:** Overlap with profile/vault trade presentation through `AchievementCard`, `PostInteractionsEngagement`, `TradeScreenshotImage` patterns — **not** full `TradeSocialLayer` from Trades IMP-03.

**Gaps vs native (source):** Targeted R:R vs realized **RTV** field parity; points display **RTV**; filter bar collapse; no-screenshot layout reserves media frame in `FeedPostScreenshot` — **IMP-15A-005** **P2** empty media space **RTV**.

**Desktop hierarchy (recommendation):** Header (avatar, name, time) → trade metadata row (symbol, direction, account, copy badge) → P&L + R:R → caption → media (omit fixed aspect when no screenshot) → linked clip strip → engagement row.

---

## 7. Clips and reels audit

| Concern | Desktop (`FeedReelCard`) | Mobile (`MobileWebClipsPager`) |
|---------|--------------------------|--------------------------------|
| Thumbnail / video | Inline in card | Full-screen vertical pager |
| Autoplay | Intersection-based in card | Active index drives playback |
| Mute | Per-card **RTV** | Global mute in pager store |
| Linked trade | `ClipLinkedTrade` patterns via helpers | Same data, different chrome |
| Tab inactive | Browser pauses **RTV** | `mobileWebClips` store |
| Impressions | Timeline tracker on list | **Not observed** in pager path |

**No global video manager** — intentional for audit; recommend **single active clip** on desktop timeline (native coordinator pattern) without new global singleton in Pass 1 — extract coordinator module in **IMP-15E**.

---

## 8. Linked Trade and Linked Clip audit

**Linkage:** `postAttachedReel` / trade `reel_id` / reel `trade_id` fields in normalizers — hydration via bootstrap embed + detail modals `stackedAttachedReel`.

**Surfaces:** Feed cards, modals, profile, vault (linked badges IMP-11A), trade detail **RTV**.

**Visibility:** `LinkedReelTradeVisibility.swift` on iOS; web uses join data from bootstrap — private trade on public clip **RTV** with authorized accounts.

**Navigation:** `onOpenAttachedReel`, trade modal opens from clip badge — **RTV** broken linked record handling.

---

## 9. Profile posts and shared content

`FeedProfilePostCard` + `FeedRoomShareCard` for room promos. Text/image/video via `FeedPostBody`. Shared trades in posts use trade join — identity must remain **profile_post** for engagement. Safe text: standard React rendering — no raw HTML **verified**.

---

## 10. Achievement content

`FeedAchievementPostCard` wraps shared `AchievementCard` + `achievementFromPost`. **Achievement image:** uses `AchievementCard` internal resolution — modal uses `achievementImagePublicUrl` in `FeedProfilePostDetailModal` only; feed card **RTV** helper usage vs IMP-12C playbook.

---

## 11. Stories carousel

`FeedStoriesBar` + `useActiveStories` — Following mode only (page hides on Global). Own story + create (`StoryPlusBadge`, compose modal). Viewed rings via view records + `rpc_v1_story_record_view`. **No postgres_changes** on stories — refresh via bootstrap/`loadStories`.

**Desktop sizing:** Keep compact strip (native-aligned); avoid full-width tall story skeleton — current bar is horizontal scroll **RTV** height.

---

## 12. Story viewer

`FeedStoryViewer` + `StoryFrame`: progress via page-driven slide index (`STORY_SLIDE_MS = 7000` on page); swipe + tap zones; owner delete; reply footer; **no** story like button; **no** analytics entry; neighbor previews on desktop.

**Entry contexts:** Feed carousel (multi-author) and Profile reuse same component — **DM referenced story** uses `/story/[id]` not scoped viewer (**P1** messages parity).

**Overlays:** `text_overlays` rendered with transform/scale/rotate — compare to native font metrics **RTV**.

---

## 13. Story replies, likes, analytics

| Capability | Native | Web |
|------------|--------|-----|
| Reply composer | `StoryReplyInputView` | `StoryReplyInput` |
| DM payload | `StoryReplyMessageSupport` | `sendStoryReply` |
| Story like | `story_likes` + EngagementStore | **Missing UI** |
| Analytics | `StoryAnalyticsViewModel` | **Missing** |
| View recording | RPC | `rpc_v1_story_record_view` in `activeStories.ts` |

Story likes are **distinct** from feed post likes (separate table). Replies should appear in Messages via existing thread **RTV** refresh behavior.

---

## 14. Story creation

| Path | Capabilities |
|------|----------------|
| `/create/story` | Full editor: `StoryEditorCanvas`, `StoryTextOverlayNode` (IMP-09A chrome only) |
| `StoryComposeModal` on Feed | Upload-centric **RTV** overlay support |
| Native | `StoryEditorView` + video text overlays on playback |

**Persistence:** `stories.text_overlays` jsonb — web publish pipeline must serialize same schema as iOS `StoryTextOverlayRecord` **RTV**.

**Recommendation:** **IMP-15H** dedicated package — do not mix with 15G viewer polish.

---

## 15. Engagement architecture

**Owners:** `likesByPost`, `commentCountsByPost`, `commentsByPost`, busy flags — all in `feed/page.tsx`. Bootstrap embed seeds initial counts when v1/v2 bootstrap used. Legacy path calls `feed_engagement_counts` RPC.

**Realtime:** Following-only INSERT on posts/profile_posts/achievement_posts/reels + reel_likes channel — patches timeline insertion; global mode relies on pagination only.

**Cross-surface:** Same post open in modal shares handlers but **duplicates state** vs profile page maps (**MF-007**). Vault saved state via provider on engagement bar.

**Recommendation:** Extract **feed engagement patch layer** (playbook ST-004) in **IMP-15F** without new global store — ref-counted session cache updates.

---

## 16. Comments and discussion

`FeedCommentsSection` in modals + expandable sections. Pagination **RTV**; optimistic insert **RTV** in page handlers. Desktop: modal-anchored pattern today — **IMP-15F** may add drawer on wide screens if PO approves (no new features).

---

## 17. Vault and sharing

`vaultRefFromFeedItem` classification per §5. `PostInteractionsEngagement` handles save/share. Share flows: `ShareToConversationsModal`, copy link via share handlers **RTV**. Public routes: `/post/[id]`, `/reel/[id]` → feed query params.

---

## 18. Livestream and Trade Room discovery

**Feed surface:** `FeedPopularRooms` (static popular list, xl+ desktop, deferred load) — **not** active broadcast cards. **No** `tradeRoomBroadcastStore` integration on feed page **verified**.

**Recommendation (IMP-15I):** Surface **active public broadcasts** using IMP-10F viewer entry contracts — read-only discovery module; do not duplicate token flow.

---

## 19. Author identity and social relationships

`FeedPostHeader` — avatar, username, verification **RTV**, follow from card **RTV** (may link to profile). Follow/unfollow updates `followingIds` for rail + Following feed reload **partial**. Block: `subscribeBlockedPeerList` removes authors from displayed `posts` but may leave session cache until refresh — **IMP-15A-011**.

---

## 20. Content creation entry points

Global Create (IMP-09A) + Feed: `StoryComposeModal`, reel edit flows, platform header actions. New content: Following realtime INSERT listeners optimistic prepend **RTV**; global requires manual refresh.

---

## 21. Owner actions, moderation matrix

| Action | Trade post | Profile post | Reel | Achievement | Story |
|--------|------------|--------------|------|-------------|-------|
| Edit | Menu **RTV** | **RTV** | `FeedReelOwnerMenu` | **RTV** | — |
| Delete | Confirm | **RTV** | Confirm | **RTV** | Viewer owner menu |
| Report/Block | `ContentModerationRoot` + menus | Same | Same | Same | — |
| Visibility | Trade visibility events | **RTV** | **RTV** | **RTV** | Expiry server-side |

**Deletion semantics:** Deleting feed post does not necessarily delete underlying trade — uses post delete handlers **RTV** per type.

---

## 22. Privacy and authorization matrix

| Vector | Enforcement | Risk |
|--------|-------------|------|
| Bootstrap RPC | Server RLS/definer subsets | Low if RPC-only path |
| Legacy REST (flag OFF / demo) | Table RLS | Medium — path rarely used when `feed` ON |
| Guest deep link fetch | Per-item REST + sign-in gate | **RTV** |
| Linked hydration | Embed in bootstrap | **RTV** private trade |
| Blocked users | Client filter on cached array | Stale until refresh **P2** |
| Media URLs | Storage policies + signed story URLs | **RTV** |
| Impressions table | Own rows RLS | N/A when recorder off |

**No confirmed P0** from static review. **Suspected P1 RTV:** guest modal previews, concurrent user sessions on shared tab cache.

---

## 23. Data architecture and RPC inventory (Feed callers)

| RPC / API | Web caller | Native caller | Flag |
|-----------|------------|---------------|------|
| `rpc_v1_feed_bootstrap` | `feedBootstrapRepository.ts` | `FeedBootstrapLoader` | `feed` ON |
| `rpc_v2_feed_bootstrap` | Same, if rank session | Same | `feedRotatingRank` |
| `rpc_v1_feed_record_impressions` | `feedImpressionRecorder.ts` | `FeedImpressionCoordinator` | rank/insights |
| `feed_engagement_counts` | Legacy load path | iOS repository | legacy |
| `rpc_v1_viewer_active_stories` | `activeStories.ts` | Feed repo | — |
| `rpc_v1_story_record_view` | `activeStories.ts` | Feed repo | — |
| REST merge | `lib/feedContent.ts` | `FeedBootstrap` enum | `feed` OFF |

**Batching:** `feedBootstrapSingleFlight.ts`, `feedBootstrapCache.ts`. **Protected:** Do not bypass bootstrap with raw `trades` SELECT on feed page when V2 ON — page uses repository **verified**.

---

## 24. State ownership and mutation impact

| State | Owner | On mutation |
|-------|-------|-------------|
| Timeline | `feed/page.tsx` | Insert/remove/patch rows; trade delete events |
| Rank session | `feedRotatingSession.ts` | Refresh, filter, scope change |
| Filters | Page state + session cache | Reset load |
| Engagement maps | Page state | Optimistic like; RT inserts |
| Stories catalog | `useActiveStories` + page | Local on create/delete |
| Scroll | `feedSessionCache` | Saved on leave **RTV** |
| Clip immersive | `mobileWebClips.ts` | Filter = reels |

See **SM-002, SM-020, SM-024, SM-025** in mutation matrix. Trade visibility: `TRADE_VISIBILITY_EVENT` listener on page.

---

## 25. Realtime architecture

Channels **RT-004–008** in `06-realtime-inventory.md` — all scoped to **Following** mode. **No feedCoordinator** — inline subscriptions in page effect. Cleanup on unmount **verified** in pattern. Stories: **no RT**. Sign-out: parent providers clear session.

**Risks:** Five channels per feed visit; no ref-count hub (**MF-010**). Global mode no live inserts — product-intentional lag.

---

## 26. Pagination, refresh, scroll restoration

Initial: `loadPosts` page 0. More: increment page / next cursor in `feedV2CursorRef`. Pull-to-refresh: flush impressions (if enabled) + rotating session forceNew. Filter change: reload from 0 with cache optional restore from `feedSessionCache`.

**Stale response:** Async loads should guard with generation counters — **IMP-15A-008** **grep RTV** `loadGeneration` pattern in page.

---

## 27. Media and playback performance

Avatars: `SafeProfileAvatar` / StorageImage presets. Trade screenshots: `postImageSrc`, `FeedPostScreenshot`. Clips: thumbnail + video element; story media signed URLs. Lazy loading on story slides (desktop lazy, mobile `priority` in viewer).

**Rerender risk:** Engagement state updates on monolith may re-render full list — **MF-023** decomposition target.

---

## 28. Current performance baseline

| Metric | Status |
|--------|--------|
| Live Feed RTV (Dec 2025 audit env) | **NOT RUN** (no JWT) |
| Historical HAR (Phase D) | Feed bootstrap **~8.58s** — indicative only |
| Build proxy | `feed/page.tsx` 3844 LOC — high hydration cost |
| Initial RPC count | 1× bootstrap (+ stories fetch parallel **RTV**) |
| Impressions RPC | 0 with default flags |

---

## 29. Appearance and responsive assessment (source)

| Surface | Issue | Severity |
|---------|-------|----------|
| Page root `tt-phase1-dark text-white` | Light mode illegibility extends **MF-008** | **P1** |
| Story frame `bg-[#0f172a]` | Hardcoded dark | **P2** |
| Right rail room avatars `border-white/10` | Non-semantic | **P2** |
| Feed column `xl:w-[720px]` | Intentional PD-FEED-WIDTH | Product |
| Dual viewport mount | Desktop renders hidden mobile tree | **P2** perf |

**Viewports (source, not measured):** 720px column centered in 1600px shell; clips immersive breaks max-width on mobile. Sidebar expanded/collapsed: content stays centered — **RTV** with IMP-01 shell.

---

## 30. Desktop layout alternatives

### Option A — Focused social timeline

Stories + filters stacked above **720px** centered column; no rail.

- **Pros:** Readable, minimal noise, matches mobile hierarchy.  
- **Cons:** No desktop discovery; wastes ultrawide.  
- **Perf:** Lowest auxiliary fetch.  
- **Deps:** Timeline only.

### Option B — Social discovery workspace

720px timeline + **280px rail** (suggested traders, popular rooms, **active livestreams if added** from existing room broadcast queries).

- **Pros:** Uses desktop width; aligns with native discovery.  
- **Cons:** Rail duplication with sidebar Explore/Rooms; extra requests.  
- **Perf:** Deferred rail load already partially implemented.  
- **Deps:** IMP-10 broadcast read paths for live module.

### Option C — Adaptive balanced (recommended)

**≥1280px:** show rail; **<1280px:** hide rail, full-width mobile behavior. Timeline **max 720px**. Stories compact strip. Comments stay modal/drawer.

- **Pros:** Native-aligned mobile; optional discovery; respects PD-FEED-WIDTH.  
- **Cons:** Requires disciplined token pass + rail content PO curation.  
- **Perf:** Bounded — rail loads after idle.  
- **Deps:** 15B layout shell; 15I for live cards.

```
┌──────────────────────────────────────────────────────────────┐
│  [Global | Following]              [Create affordance]        │
│  [Stories carousel ─────────────────────────────────────]     │
│  [All][Trades][Clips][Posts][Achievements]                     │
├──────────────────────────────┬──────────────────────────────┤
│  Timeline 720px               │  Rail 280px (≥1280 only)     │
│  cards…                       │  Suggested · Rooms · Live*   │
└──────────────────────────────┴──────────────────────────────┘
 * Live = existing broadcast discovery only, if PO approves in 15I
```

---

## 31. Classified findings register (IMP-15A)

| ID | Sev | Title | Evidence | MF / WP |
|----|-----|-------|----------|---------|
| IMP-15A-001 | P1 | `feedRotatingRank` OFF → web feed order ≠ iOS production | Source verified | MF-014, WP-060 |
| IMP-15A-002 | P1 | Impression recorder inactive under default flags | Source verified | MF-014 |
| IMP-15A-003 | P1 | Engagement state fragmented in feed monolith | Source verified | MF-007, WP-061 |
| IMP-15A-004 | P1 | Feed page `tt-phase1-dark` / hardcoded light-on-dark | Source verified | MF-008 |
| IMP-15A-005 | P2 | Trade cards empty screenshot reserved space | Suspected | RTV |
| IMP-15A-006 | P1 | Story likes + owner analytics missing on web | Source verified | MF-025 ext |
| IMP-15A-007 | P1 | DM `dmReferencedStory` not implemented (`/story/[id]` fallback) | Source verified | WP-062 |
| IMP-15A-008 | P2 | Filter switch / async load stale timeline risk | Suspected | RTV |
| IMP-15A-009 | P2 | Mobile clips pager impressions not tracked | Source verified | rank readiness |
| IMP-15A-010 | P2 | No unified clip playback coordinator (multi-play risk) | Source verified | 15E |
| IMP-15A-011 | P2 | Blocked user removal may leave session cache rows | Partial | RTV |
| IMP-15A-012 | P2 | No active livestream discovery on Feed | Source verified | 15I |
| IMP-15A-013 | P2 | Global feed mode lacks realtime new posts | Intentional? | Product |
| IMP-15A-014 | P1 | 3844 LOC monolith blocks V2 iteration | Source verified | MF-023 |
| IMP-15A-015 | P3 | Filter bar scroll-hide (native) missing | Source verified | 15B |
| IMP-15A-016 | P2 | Story text overlay font metrics parity unverified | Suspected | 15G RTV |
| IMP-15A-017 | P2 | Achievement feed card media helper consistency | Partial | IMP-12C |
| IMP-15A-018 | P1 | Performance baseline NOT RUN for current tree | Blocked | MF-022 |

---

## 32. Proposed implementation packages

| Package | Scope | Deps | Parallel? |
|---------|-------|------|-----------|
| **IMP-15B** | Desktop/mobile canvas, filters, stories placement, semantic appearance, session ownership extraction (read-only shell first) | IMP-01 tokens | **First** |
| **IMP-15C** | Trade cards, linked clip, copy-trade badges, no-screenshot layout, trade detail nav | 15B; shared card approval with Profile/Vault | After 15B |
| **IMP-15D** | Profile posts, achievements, room share, classification | 15B | ∥ 15C partial |
| **IMP-15E** | Clips, playback lifecycle, mobile pager alignment | 15B | After 15C partial |
| **IMP-15F** | Engagement, comments, vault, sharing, optimistic reconciliation | 15B–D | After cards stable |
| **IMP-15G** | Stories carousel + viewer contexts, replies, likes, analytics | 15B; Messages contracts | ∥ 15F partial |
| **IMP-15H** | Story creation, overlays, cross-platform publish | 15G; protected editor files | After 15G |
| **IMP-15I** | Discovery rail, livestream cards, follow actions | 15B, IMP-10F contracts | PO optional |
| **IMP-15J** | Pagination, scroll restore, stale guards, ranking **readiness** (no prod flag) | 15B | Late |
| **IMP-15K** | Integrated regression matrix | All | Last |

**Ranking rollout:** Separate approval — enable `feedRotatingRank` only after IMP-15J RTV + staging verification SQL + iOS checklist X1–X2 items for feed.

---

## 33. Shared-file concurrency restrictions

Do **not** modify concurrently across packages:

- `app/(app)/feed/page.tsx` (only one IMP owner at a time — split in 15B first)
- `app/components/feed/feedPostHelpers.ts`
- `lib/backendV2/feedBootstrapRepository.ts` (protected registry)
- `lib/feedRotatingSession.ts`, `lib/feedImpressionRecorder.ts` (impression contract)
- `PostInteractionsEngagement`, `vault/refs.ts`
- `app/components/create/StoryEditorCanvas.tsx` (15H only)
- Profile page story viewer hooks during IMP-14 parallel — coordinate story fixes in 15G

**Coordinate with IMP-14:** Shared trade/achievement cards, `FeedStoryViewer` used on profile.

---

## 34. Verification matrix (future)

| Area | Scenarios | Source | Auth RTV | Public RTV | iOS cross |
|------|-----------|--------|----------|------------|-----------|
| **Content** | Trade ±screenshot, copy-trade, linked clip/trade, text/image/video post, achievement, room share, shared trade, deleted/private/unavailable linked | Required | Yes | Guest deep links | Yes |
| **Timeline** | Empty/populated, Following/Global, each filter, infinite scroll, refresh, rapid filter switch, concurrent refresh+page, duplicates, end-of-feed, scroll restore, warm return from profile/trade/reel/comments/rooms | Required | Yes | Partial guest | Yes |
| **Engagement** | Like/unlike, comments/replies, vault save/unsave, share, follow/unfollow, owner edit/delete, report, block | Required | Yes | — | Yes |
| **Stories** | Own/following, image/video, multi-slide/multi-author, feed/profile/DM entry, reply, like, analytics, expired, creation w/ text overlays | Required | Yes | — | **Required** |
| **Livestreams** | Active public broadcast, OBS prep hidden, ended, watch CTA, room nav, General Voice overlap, mini-player | Required | Yes | — | Yes |
| **Security** | Owner, visitor, guest, blocked, private content, unauthorized mutations, stale cache | Required | Yes | Partial | Yes |
| **Appearance** | Light/dark/OG, sidebar expanded/collapsed, mobile, missing media, loading/error | Required | Visual | Visual | Spot |
| **Performance** | Initial request count, bootstrap latency, pagination, long session | Required | HAR | — | Optional |
| **Ranking** | v1 vs v2 order (staging flag only), impression recording after dwell | Staging only | Yes | — | Yes |

**Test accounts:** Owner, follower, non-follower, blocked pair, TraxPro, user w/ large feed history, disposable trades/posts/reels/stories — **staging only**.

**Distinction:** This audit = **source verified**. RTV = staging auth accounts, HAR, iOS device cross-check. **Do not mutate production data.**

---

## 35. Protected dependency blockers

- `rpc_v1_feed_bootstrap` / `rpc_v2_feed_bootstrap` signatures and grants (**registry D**)
- `feed_content_impressions` + `rpc_v1_feed_record_impressions` semantics
- Channel names `feed-*` (**RT-004–008**)
- `feed_engagement_counts` shared with iOS interaction repo
- Feature flag defaults: do not enable `feedRotatingRank` in prod without WP-060
- **MF-016** staging isolation may block flag RTV

---

## 36. Decisions requiring product owner approval

1. Desktop layout **A / B / C** (default **C**).  
2. Retain **720px** timeline vs widen for text posts only.  
3. **Livestream discovery** on Feed rail — yes/no (data from existing broadcast state only).  
4. **Global feed realtime** — keep pagination-only or add inserts.  
5. **feedRotatingRank** cutover timing (separate from V2 UI pass).  
6. **Story creation** — in-feed modal vs route-only for Pass 1.  
7. **Comments UX** on desktop — modal vs drawer.  
8. Scope of **shared trade card** changes with Profile IMP-14C.  
9. Whether **IMP-15** supersedes roadmap label **IMP-05** in progress tracker (renaming only).

---

## 37. Method & limitations

- **Verified:** Routes, RPC names, flag defaults, impression gating, component inventory, iOS file references, layout classes.  
- **RTV not performed:** Browser perf, HAR, ranking order A/B, story overlay pixel parity, guest deep links, light mode screenshots, concurrent pagination.  
- **Not performed:** Flag toggles, schema/RPC edits, production data, Psychology Coach build fix.

---

**Stop here for product owner approval** before IMP-15B or any Feed implementation.

*End of IMP-15A*
