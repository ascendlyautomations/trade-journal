# IMP-15D — Feed Web V2 Posts, Achievements & Shared Content

**Status:** Implemented — **verification pending (product owner visual/functional review)**  
**Date:** 2025-12-01  
**Depends on:** [IMP-15C](./64-imp-15c-feed-trade-cards-report.md)

---

## Summary

Feed **profile posts** and **achievement posts** now share the IMP-15C social card shell (`tt-feed-v2-social-card`), semantic headers (`FeedPostHeader` `tradeV2` + `feedV2Kind`), engagement row, and scoped canvas tokens. **Trade cards** and **reel cards** are unchanged in behavior. Room-share profile posts reuse `FeedRoomShareCard` with existing join/navigation contracts.

---

## Native / web parity matrix (non-trade feed)

| Content | Native (Feed) | Web (post-IMP-15D) | Class |
|---------|----------------|---------------------|-------|
| Text post | Author + body + engagement | Header → engagement → caption (V2 `ExpandableText`) | Partial **RTV** caption placement vs iOS |
| Image post | Bounded media | `FeedProfilePostMedia` + `ContentMediaPreview` | Equivalent |
| Multi-image | **Not in bootstrap audit** | Single `image_url` only (unchanged) | Equivalent |
| Achievement post | Category + title + amount + media | Nested `AchievementCard` `feedV2` | Partial **RTV** |
| Prop / live payout | Authorized amount fields | `AchievementPublicContentStack` + semantic payout colors | Equivalent data |
| Passed eval / milestone | Type labels from `achievement_type` | `achievementFromPost` (unchanged) | Equivalent |
| Manual vs system | User achievements in feed; streaks not feed items | Unchanged classification | Equivalent |
| Shared Trade Room | Room share on profile post | `FeedRoomShareCard` in embed region | Equivalent |
| Shared trade/clip/post via DM | Messages / room cards | **Not** separate feed kinds in bootstrap | Out of scope |
| Vault / engagement | Type-specific refs | `vaultRefFromFeedItem` unchanged | Protected |
| Owner overflow | Context menu | `FeedPostModerationMenu` | **RTV** |

**Reels / clips:** deferred **IMP-15E** (not modified).

---

## Card hierarchies (web V2)

| Kind | Order |
|------|--------|
| **Trade** (15C) | Header → media → engagement → P&L/stats → caption → timing/embeds |
| **Post** | Header → media or room embed → engagement → caption |
| **Achievement** | Header → achievement nest → engagement |

Text-only posts omit media nodes (no empty frame). Achievements without images use compact nested stack only.

---

## Supported public fields (unchanged contracts)

- **Posts:** `content`, `image_url`, `image_crop`, room share columns, `profiles` join — bootstrap/RPC only.
- **Achievements:** `achievement_posts` + nested `achievements` row via `FEED_ACHIEVEMENT_POSTS_SELECT` / `achievementFromPost`.
- **Identity:** `feedKind: profile | achievement`; vault `profile_post` / `achievement`; engagement on post ids — unchanged.

---

## Shared content & unavailable handling

| Type | Presentation | Navigation |
|------|--------------|------------|
| Trade Room share | `FeedRoomShareCard` (authorized room fields) | Join/open room — unchanged |
| Unavailable room | Existing guard when `room_id` missing | Card not rendered (`isRoomSharePost`) |

No new sharing contracts. Cross-type reshares in feed (shared trade as profile post body) were **not** present in authorized bootstrap slices inspected in 15A — DM/room embed paths unchanged.

---

## IMP-14 / IMP-12C coordination

| Surface | Change |
|---------|--------|
| `ProfilePostCard` | **No edits** (IMP-14C gallery) |
| `AchievementCard` | Optional `feedV2` — `div` nest, semantic classes; default card unchanged for `/achievements` and profile |
| `AchievementPublicContentStack` | Unchanged API; feed V2 colors via scoped CSS |
| `FeedPostHeader` | `feedV2Kind` for Post/Achievement/Trade — trade cards pass explicit kind |

---

## Files

| File | Change |
|------|--------|
| `FeedProfilePostCard.tsx` | V2 shell, caption, room embed, preview `fixedFrame` |
| `FeedAchievementPostCard.tsx` | V2 shell + achievement stack |
| `FeedProfilePostMedia.tsx` | **New** — bounded post media |
| `FeedPostHeader.tsx` | `feedV2Kind` |
| `AchievementCard.tsx` | `feedV2` nested presentation |
| `feedV2Canvas.css` | Social card alias, post/achievement blocks |
| `lib/feedSocialCardPresentation.ts` | Caption/media/payout helpers |
| `lib/feedSocialCardPresentation.test.ts` | Unit tests (8) |

---

## Public / landing consumers

`CreatePostFeedPreview` and marketing paths use `FeedProfilePostCard` with `preview` — legacy chrome when native iOS; web preview uses V2 shell without navigation. `screenshotFixedFrameClassName` preserved for framed marketing previews.

---

## Ranking / impressions / flags

**No changes** to bootstrap RPCs, `feedRotatingRank`, impression tracker, pagination, or feature flags.

---

## Verification

| Layer | Result |
|-------|--------|
| `lib/feedSocialCardPresentation.test.ts` | **8/8 pass** |
| `lib/feedTradeCardPresentation.test.ts` (regression) | **5/5 pass** |
| `tsc` (touched feed post/achievement paths) | **Pass** |
| ESLint touched components | Pre-existing `any` on feed post props (unchanged pattern) |
| `npm run build` | **Not run** — unrelated `ImportPageContent.tsx` blocker (out of scope) |
| Browser matrix (prompt §26) | **NOT RUN** |

---

## Remaining gaps (Pass 2 / Pass 3)

| ID | Item | Package |
|----|------|---------|
| P2-Feed-001 | Engagement bar semantic icons (all card types) | IMP-15F |
| P2-Feed-005 | Portaled menu contrast on feed | IMP-15F |
| P2-Feed-004 | Full authenticated RTV matrix | PO + IMP-15B/D |
| P3-Feed-002 | Engagement patch layer (MF-007) | IMP-15F |

---

## Protected dependency confirmation

No changes to: Supabase schema/RLS/RPC, achievement persistence/payout math, sharing contracts, engagement store, vault architecture, feed ranking, reels, stories, global appearance tokens, IMP-15B workspace, IMP-15C trade hierarchy, or Profile gallery packages.

---

## PO review focus

- Light/Dark/OG post and achievement cards  
- Text-only vs image vs room-share posts  
- Achievement with/without image; payout colors  
- Long caption expand/collapse  
- Create-post preview (`CreatePostFeedPreview`)  
- Trade card regression spot-check  
- Sidebar / rail layout unchanged  

**Stop before IMP-15E** (clip/reel card modernization).

*End of IMP-15D*