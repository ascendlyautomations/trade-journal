# IMP-15F — Feed Engagement, Comments & Replies

**Status:** Implemented — **verification pending (product owner visual/functional review)**  
**Date:** 2025-12-01  
**Depends on:** [IMP-15E](./66-imp-15e-feed-clips-playback-report.md)

---

## Summary

Feed web V2 now uses a scoped **`surface="feed-v2"`** engagement bar (Lucide icons, semantic tokens, vault alignment) on timeline cards and feed detail modals. Comment composer and lists in feed modals use semantic inputs under `tt-feed-v2-comments-section`. **No new engagement store**, **no mutation contract changes**, **no additional realtime** — `likesByPost`, optimistic toggles, `useCommentLikes`, and bootstrap embeds unchanged.

---

## Engagement ownership (audit)

| Layer | Owner | IMP-15F change |
|-------|--------|----------------|
| Likes / counts | `feed/page.tsx` maps + bootstrap | **None** |
| Like mutations | Existing toggles + rollback | **None** |
| Comments load/submit | Feed modals + page handlers | **None** |
| Comment likes | `useCommentLikes` in `FeedCommentsSection` | **None** |
| Vault save | `VaultEngagementTrailing` + `useVault` | Presentation class only |
| Clips pager rail | Custom `ClipRailButton` (immersive) | **Unchanged** — dark overlay context |
| Profile surfaces | Default `surface="default"` on shared `PostInteractionsEngagement` | **Protected** |

**MF-007 / P3-Feed-002:** Central engagement patch layer remains deferred — presentation-only pass.

---

## Presentation

| Surface | Engagement | Comments |
|---------|------------|----------|
| Trade / post / achievement / reel cards | `FeedPostActions` / `FeedReelCardActions` → `surface` when `tradeV2` | Modal-only |
| Trade / post / achievement / reel modals | `surface={feedEngagementSurfaceForWeb(...)}` | `feedV2` on `FeedCommentsSection` |
| Native iOS WebView feed | Legacy emoji bar (`default`) | Legacy composer styles |
| Profile / non-feed consumers | Unchanged default | Unchanged |

**Helper:** `feedEngagementSurfaceForWeb(isNativeIos)` → `"feed-v2" | "default"`.

---

## Native / web parity (engagement UX)

| Capability | Native | Web post-15F | Class |
|------------|--------|--------------|-------|
| Like / unlike | EngagementStore | Page maps + optimistic | Equivalent contract |
| Comment entry | Detail / clips | Modal + clips rail | Partial **RTV** chrome |
| Share | Share sheet | `EngagementShareButton` | Equivalent |
| Vault | Vault store | `vaultRefFromFeedItem` | Equivalent |
| Comment replies | Thread UI | `FeedCommentList` threads | Unchanged logic |
| Emoji vs icon bar | SF Symbols | Lucide on web V2 | Partial **RTV** aesthetic |

---

## Files

| File | Change |
|------|--------|
| `PostInteractions.tsx` | `surface="feed-v2"` Lucide bar |
| `EngagementCountButton.tsx` | `boxedClassName` override |
| `EngagementShareButton.tsx` | V2 button class |
| `VaultEngagementButton.tsx` | V2 shell + vaulted state |
| `FeedPostActions.tsx` / `FeedReelCardActions.tsx` | Pass `surface` |
| `FeedPostDetailModal.tsx` + profile + reel modals | `surface` + comments `feedV2` |
| `FeedCommentsSection.tsx` | `feedV2` shell |
| `FeedCommentComposer.tsx` | Semantic input/submit |
| `FeedCommentList.tsx` | List scope class |
| `feedV2Canvas.css` | Engagement + comments tokens |
| `lib/feedEngagementPresentation.ts` | Surface helper + tests |

---

## Protected (IMP-15C–E + platform)

- Playback ownership, linked trade/clip navigation  
- Ranking, impressions, `feedRotatingRank`, feature flags  
- RPC / RLS / schemas  
- Clips pager playback generation guard (15E)  
- `ProfileAchievementSocialCard` / profile galleries default engagement  

---

## Verification

| Layer | Result |
|-------|--------|
| `lib/feedEngagementPresentation.test.ts` | **5/5 pass** (+ wiring checks) |
| `lib/feedTradeCardPresentation.test.ts` | **5/5 pass** (regression) |
| `lib/feedSocialCardPresentation.test.ts` | **8/8 pass** (regression) |
| `tsc` touched paths | **Pass** |
| Browser: likes, vault, comments matrix | **NOT RUN** (carry to integrated Feed RTV) |
| `npm run build` | **Not run** — unrelated blocker |

---

## Remaining gaps

| ID | Item | Package |
|----|------|---------|
| P3-Feed-002 | Engagement patch layer (MF-007) | Pass 3 |
| — | Clips immersive rail semantic Light contrast | Pass 2 RTV |
| — | Portaled moderation menu contrast | Pass 2 RTV |

---

## PO review focus

- Light / Dark / OG engagement on all four card types  
- Vault saved / unsaved states on V2 buttons  
- Comment composer contrast in detail modals  
- Reply strip + attach trade chip  
- Rapid like/unlike + comment submit (no double count)  
- Cross-surface: card count matches modal after toggle  

**Stop before IMP-15G** (Stories).

*End of IMP-15F*