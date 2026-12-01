# IMP-15C — Feed Web V2 Trade Cards & Linked Content

**Status:** Implemented — **verification pending (product owner visual/functional review)**  
**Date:** 2025-12-01  
**Depends on:** [IMP-15B](./63-imp-15b-feed-workspace-implementation-report.md)

---

## Summary

Web Feed **trade posts** (`feedKind: trade` / `FeedPostCard`) now use semantic V2 surfaces under `[data-tt-feed-v2]`, native-aligned hierarchy, on-image linked-clip badge, realized RR preference, and compact no-screenshot layout. Posts, achievements, and reel cards are **unchanged**.

---

## Native / web parity matrix (trade card)

| Capability | Native (FeedItemRow trade) | Web (post-IMP-15C) | Class |
|------------|---------------------------|---------------------|-------|
| Author + time | FeedAuthorHeader | FeedPostHeader `tradeV2` | Equivalent |
| Media-first layout | screenshot + overlay clip | FeedTradeCardMedia + overlay | Partial **RTV** |
| Engagement under media | Feed engagement row | FeedPostActions `tradeV2` | Equivalent structure |
| P&L + symbol + direction | tradePostDetails | FeedPostBody metrics | Equivalent |
| Account type badge | Public account semantics | `tt-feed-v2-trade-account-badge` | Equivalent |
| Copy-traded presentation | Copy badges | CopyTradedBadge + summary | Equivalent |
| Targeted vs realized RR | Native summary fields | `feedTradeDisplayRr` | Partial **RTV** numeric |
| Points | When in embed | `resolveTradePoints` | Equivalent |
| Public description | feedCaptionPreview | ExpandableText | Equivalent |
| Timing / session row | timing presentation | TradeCardTimingBlock | Equivalent |
| Linked clip on image | FeedLinkedClipImageOverlay | ViewReelBadge overlay | Equivalent UX |
| Linked clip footer embed | linkedEmbeds | ReelThumbnailPreview when no screenshot | Equivalent |
| Vault / like / comment | EngagementStore | PostInteractionsEngagement | Unchanged contract |
| Owner overflow | context menu / report | FeedPostModerationMenu | **RTV** depth |
| Impression tall card | 240px qualification | Unchanged tracker | Protected |

**Highest remaining gaps:** engagement icon Light contrast inside `PostInteractionsEngagement` (IMP-15F); full numeric RTV vs iOS TradeSummary.

---

## Card hierarchy (web)

1. Author header (profile link, Trade/Copy label, timestamp, overflow)  
2. Trade screenshot (bounded height) + optional linked-clip badge  
3. Engagement row  
4. P&L, instrument, direction, account badge, RR, points  
5. Public description  
6. Timing block (+ View Clip badge when no on-image overlay)  
7. Copy-trade summary / badges  
8. Footer reel thumbnail (only when **no** screenshot overlay)

---

## Supported public fields (unchanged data)

From bootstrap / `post` + `trades` join: `pnl`, `rr`, `realized_rr` (join), `points`, ticker, direction, account_type/mode, `public_description`, entry/exit timing, `image_url`, attached `reels` embed, `copy_trade_mode_summary`. No new client fetches.

---

## Files

| File | Change |
|------|--------|
| `FeedPostCard.tsx` | V2 shell, hierarchy, RR helper, clip overlay gating |
| `FeedPostBody.tsx` | V2 typography, P&L displayable, compact mode |
| `FeedPostHeader.tsx` / `FeedPostMetaRow.tsx` | Optional `tradeV2` |
| `FeedPostActions.tsx` | `tradeV2` engagement wrapper |
| `FeedTradeCardMedia.tsx` | **New** — media + overlay |
| `feedV2Canvas.css` | Trade card token block |
| `lib/feedTradeCardPresentation.ts` | RR / P&L / reel helpers |
| `lib/feedTradeCardPresentation.test.ts` | Unit tests (5 pass) |

---

## IMP-14 coordination

- **No** `ProfileTradeCard` edits.  
- Shared `FeedPostHeader` gains optional `tradeV2` — profile/post cards call without flag.  
- Shared `TradeCardTimingBlock`, `ViewReelBadge`, `PostInteractionsEngagement` unchanged behavior.

---

## Ranking / impressions

**No changes** to flags, bootstrap, impression tracker, or card `feedKind` keys. Impression wrapper remains parent `div` in `FeedPostList`.

---

## Verification

| Layer | Result |
|-------|--------|
| `lib/feedTradeCardPresentation.test.ts` | **5/5 pass** |
| `tsc` feed trade paths | **Pass** |
| ESLint touched feed components | Clean (excl. pre-existing feed page `any`) |
| `npm run build` | **Fail** — unrelated `ImportPageContent.tsx` (unchanged) |
| Browser matrix (IMP prompt §20) | **NOT RUN** |

---

## Pass 2 / Pass 3

| ID | Item | Package |
|----|------|---------|
| P2-Feed-001 | Engagement bar semantic icons (Light) | IMP-15F |
| P2-Feed-005 | PostInteractions portaled menu contrast on feed | IMP-15F |
| P3-Feed-002 | Engagement patch layer | IMP-15F |

---

## PO review focus

- Light/Dark/OG trade card contrast  
- Linked clip on screenshot vs thumbnail-only trades  
- No-screenshot compact cards  
- Realized RR display vs iOS  
- Sidebar expand/collapse at 1366×768  

**Stop before IMP-15D** (posts / achievements).

*End of IMP-15C*