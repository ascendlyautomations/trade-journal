# IMP-15E — Feed Web V2 Clips, Reels & Playback

**Status:** Implemented — **verification pending (product owner visual/functional review)**  
**Date:** 2025-12-01  
**Depends on:** [IMP-15D](./65-imp-15d-feed-posts-achievements-report.md)

---

## Summary

Feed **timeline reel cards** use the IMP-15D social shell with poster-only previews (no timeline `<video>`). **Dedicated Clips** filter on desktop now uses a **bounded vertical pager** (native-aligned) instead of duplicated timeline cards; mobile immersive pager unchanged in contract with V2 chrome on desktop variant. Playback ownership remains: list = posters; modal = `ReelClipPlayback`; pager = single active `<video>`.

---

## Native / web parity matrix (clips)

| Capability | Native | Web (post-IMP-15E) | Class |
|------------|--------|---------------------|-------|
| Mixed feed clip card | Media + engagement | `FeedReelCard` V2 shell | Partial **RTV** hierarchy |
| Clips filter pager | `FeedClipsPagerView` | `MobileWebClipsPager` mobile + **desktop variant** | Partial **RTV** |
| Timeline video autoplay | No | No (poster + detail/pager) | Equivalent |
| Active clip playback | Coordinator | Pager `active` index | Partial **RTV** |
| Mute default | Muted | `muted` state + LiveKit guard | Equivalent |
| Linked trade chip | Rail / badge | `LinkedTradeBadge` + `hasResolvableLinkedTrade` | Equivalent contract |
| Linked clip on trade | Overlay | IMP-15C unchanged | Protected |
| Vault / engagement | `reel` ref | `vaultRefFromFeedItem` | Unchanged |
| Profile gallery poster | Idle poster | `ProfileReelCard` untouched | Protected IMP-14C |
| Impressions | Native thresholds | Optional tracker; wired to pager sections | **RTV** when recording enabled |

---

## Playback ownership

| Context | Video owner | Activation |
|---------|-------------|------------|
| `FeedReelCard` | None (`ReelIdlePoster` only) | Open detail modal |
| `FeedReelDetailModal` | `ReelClipPlayback` / `DetailModalVideo` | User opens modal |
| `MobileWebClipsPager` | One `<video>` per **active** page | Scroll snap + `activeIndex` |
| `ProfileReelCard` | None | IMP-14C idle poster |

No new global playback store. Pager adds **playback generation** guard so stale `play()` resolves do not keep off-screen audio.

---

## Standard Feed reel card (V2)

1. Header (`feedV2Kind: clip`)  
2. Bounded poster media (`FeedReelCardMedia` → `ReelThumbnailPreview` `feedV2`)  
3. Engagement + linked trade badge  
4. Caption (`ExpandableText`)

---

## Dedicated Clips workspace

| Viewport | Behavior |
|----------|----------|
| Mobile (`md` hidden) | Full-height immersive pager (existing) |
| Desktop (`md+`, reels filter) | Centered `max-w-[24rem]`, `min(85vh, 44rem)` pager, `object-contain` video |

Does not render `FeedPostList` behind desktop pager.

---

## Files

| File | Change |
|------|--------|
| `FeedReelCard.tsx` | V2 shell, caption order, `FeedReelCardMedia` |
| `FeedReelCardMedia.tsx` | **New** |
| `FeedReelCardActions.tsx` | `tradeV2`, linked badge |
| `LinkedTradeBadge.tsx` | Optional `feedV2` semantic badge |
| `ReelThumbnailPreview.tsx` | `feedV2` chrome |
| `MobileWebClipsPager.tsx` | `variant`, impression ref, playback generation |
| `feed/page.tsx` | Desktop clips pager |
| `feedV2Canvas.css` | Reel + desktop clips tokens |
| `lib/feedReelCardPresentation.ts` | Poster presence helpers |
| `lib/feedReelCardPresentation.test.ts` | Unit tests |

---

## IMP-14 / IMP-15 coordination

- **No** `ProfileReelCard` edits.  
- **No** changes to `ReelClipPlayback` contract (detail modal).  
- Trade linked-clip overlay (IMP-15C) unchanged.

---

## Ranking / impressions / flags

**No** changes to bootstrap, `feedRotatingRank`, or recorder flags. Optional `observeImpression` passed into **both** pager instances (mobile + desktop) with `feedKind: reel` — fires only when recording enabled and visibility thresholds met (not on poster-only timeline cards).

---

## Verification

| Layer | Result |
|-------|--------|
| `lib/feedReelCardPresentation.test.ts` | **4/4 pass** |
| `lib/feedSocialCardPresentation.test.ts` | **8/8 pass** (regression) |
| `lib/feedTradeCardPresentation.test.ts` | **5/5 pass** (regression) |
| `lib/feedReelMedia.test.ts` | **15/15 pass** |
| `tsc` touched reel paths | **Pass** |
| `npm run build` | **Not run** — unrelated blocker |
| Browser / playback RTV matrix | **NOT RUN** |

---

## Remaining gaps

| ID | Item | Package |
|----|------|---------|
| P2-Feed-001 | Engagement icon contrast on clip rows | IMP-15F |
| P3-Feed-002 | Unified engagement patch layer | IMP-15F |
| — | iOS `FeedVideoPlaybackCoordinator` parity | Pass 3 / optional coordinator extract |

---

## PO review focus

- Mixed-feed clip card (Light/Dark/OG)  
- Desktop Clips filter pager sizing + `object-contain`  
- Mobile immersive unchanged feel  
- Linked trade from clip  
- View clip from trade card regression  
- Mute / active clip when scrolling quickly  
- Profile clips gallery still poster-only  

**Stop before IMP-15F** (engagement / comments).

*End of IMP-15E*