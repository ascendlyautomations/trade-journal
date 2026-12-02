# IMP-15J — Feed Web V2: Lifecycle, Pagination & Rotating Ranking Readiness

**Status:** Complete — **Pass 1 closure & Pass 3 readiness assessment (product owner review)**  
**Date:** 2025-12-01  
**Depends on:** [IMP-15A](./62-imp-15a-feed-web-v2-preflight-report.md)–[15I](./71-imp-15i-feed-discovery-livestreams-report.md)  
**Does not authorize:** Production `feedRotatingRank` activation, impression recording in prod, or RPC/migration changes.

---

## Summary

Verified source-level Feed V2 lifecycle: bootstrap, filters, pagination, session cache, stale-response guards, V1/V2 fallback wiring, impressions (gated OFF), media and discovery gating. Added **`lib/feedLifecycleReadiness.test.ts`** (3 tests). **No** localized regressions from IMP-15B–15I required code fixes in this package.

**Readiness conclusion:** **Conditionally ready for controlled Pass 3 validation** — web client path is wired; staging must prove deployed `rpc_v2_feed_bootstrap` contract, impression RTV, pagination cursor restore, and cross-platform order parity before any flag flip.

---

## Feature flag inventory

| Flag | Web default | Override | iOS production (shipped set) | Effective web today |
|------|-------------|----------|------------------------------|---------------------|
| `backendV2.feed` | **ON** | `NEXT_PUBLIC_BACKEND_V2_FEED`, `localStorage` | ON | `rpc_v1_feed_bootstrap` via `loadFeedBootstrapForUser` |
| `backendV2.feedRotatingRank` | **OFF** | `NEXT_PUBLIC_BACKEND_V2_FEED_ROTATING_RANK`, `localStorage` | **ON** | Inactive — chrono v1 cursor path |
| Impression recorder | OFF (derived) | Same flags as above | ON when rank/insights | `recordsCreatorContentViewsEnabled()` → **false** |

**Dependencies:** Impressions require `feedRotatingRank` **or** `profileInsights`. Rank v2 RPC runs only when **both** `feedRotatingRank` AND `rankSession` are present (`feedBootstrapRepository.ts`).

**Call sites (web):** `app/(app)/feed/page.tsx` (`loadPosts`, refresh, rotating session), `lib/feedImpressionRecorder.ts`, `lib/feedImpressionTracker.ts`, `lib/creatorShareTracking.ts`, `app/profile/insights/ProfileInsightsPageClient.tsx`.

**Not modified:** Defaults, env, native flags, production config.

---

## Feed request lifecycle (source-grounded)

```mermaid
flowchart TD
  A[Feed page mount / filter change] --> B{feedDefaultModeReady?}
  B -->|no| wait[Wait default mode]
  B -->|yes| C{Session cache hit?}
  C -->|yes, same key| R[restoreFeedSession + scroll]
  C -->|no or filter change| D[bumpFeedRequestGeneration]
  D --> E[resetFeedState or forceRefresh]
  E --> F[loadPosts page 0]
  F --> G{backendV2.feed ON?}
  G -->|no| REST[Legacy merge buffer path]
  G -->|yes| H[loadFeedBootstrapForUser]
  H --> I{cache + single-flight}
  I --> J{feedRotatingRank + rankSession?}
  J -->|yes| V2[rpc_v2_feed_bootstrap]
  J -->|no| V1[rpc_v1_feed_bootstrap]
  V2 -->|fail| FB[fallback v1 cursor=null replace timeline]
  V1 --> K[Map items + engagement + stories echo]
  K --> L[persistFeedSnapshot + page++]
  L --> M[Scroll sentinel loadPosts]
  M --> H
  R --> N[Rail: discoveryActive?]
  N -->|yes| O[Live / traders / rooms fetches]
  N -->|no| skip[No discovery requests]
  F --> P[useActiveStories gated feedReady on RPC path]
```

| Request | Owner | When skipped |
|---------|--------|--------------|
| `rpc_v1_feed_bootstrap` | `feed/page.tsx` → `loadFeedBootstrapForUser` | Demo mode, flag OFF (throws) |
| `rpc_v2_feed_bootstrap` | Same | `feedRotatingRank` OFF |
| Bootstrap module cache | `feedBootstrapCache` | Page 0 only; `force` invalidates user |
| Stories REST | `useActiveStories` | Following + ids; **deferred until `feedReady`** when RPC owns stories |
| Discovery rail | `FeedRightRail` children | `discoveryRailEligible === false` |
| Impressions RPC | `feedImpressionRecorder` | Flags OFF — no queue |
| Following prefetch | `loadPosts` page 0 | After first default-mode resolution |

**Duplicate overlap avoided:** Single-flight per cache key; stories wait for bootstrap seed; rail gated by column width.

---

## Initial loading & cache

| Scenario | Behavior | Evidence |
|----------|----------|----------|
| Cold auth visit | Page 0 bootstrap RPC (or REST if flag off) | `loadPosts` + `feedDefaultModeReady` |
| Warm module cache | `readFeedBootstrapCache` on page 0 | `feedBootstrapRepository` |
| In-tab session restore | `readFeedSession` per `user:mode:filter` | `feedSessionCache` Map |
| Filter/mode change | `forceRefresh`, `resetFeedState`, new generation | `useEffect` `feedInitKey` |
| Default Following | Following ids from session echo or prefetch | `loadPosts` early branch |
| Sign-out isolation | `clearFeedSessionsForUser` | `UserProfileProvider` |
| Bootstrap failure | `feedLoadError` on page 0 | `loadPosts` catch |

**Gap (Pass 3):** `FeedSessionSnapshot` does not persist `feedV2CursorRef` or in-memory `feedRotatingSession` — after full remount, scroll/posts restore but **load-more may send wrong cursor until full reload**. Documented in `feedLifecycleReadiness.test.ts`. Not introduced by 15B–15I; fix deferred to rank activation work.

---

## Filters

**Supported:** `all` | `trades` | `posts` | `achievements` | `reels` (`FeedContentFilter`).

| Check | Status |
|-------|--------|
| Per-filter session key | Source verified |
| Stale response guard (`feedRequestGenerationRef`) | Source verified |
| Pagination refs reset on filter change | `resetFeedState` |
| Clips pager only on `reels` | Source verified |
| Stories bar Following scope | Source verified |
| Realtime INSERT hooks scoped by filter | `contentType` guards in effects |

---

## Pagination

**Active path (prod web):** V1 composite cursor `created_at|kind|id` via `bootstrap.data.next_cursor` → `feedV2CursorRef`.

**Inactive path (flag OFF):** Rank cursor `score|kind|id` + `scanCursor` for older chrono tail — implemented in `loadPosts` + `feedRotatingSession`.

| Check | V1 path | V2 rank path |
|-------|---------|----------------|
| Concurrent load-more | `loadingRef` gate | Same |
| Duplicate rows | Client append + realtime dedupe | Same + rank session |
| End of list | `page_meta.has_more` | Same |
| Fallback poison | N/A | Clears cursor, **replaces** timeline (`rotatingRankFallback`) |
| Filter change during fetch | Generation discard | Same |

---

## Rotating ranking contract audit

| Item | Source | Deployed DB |
|------|--------|-------------|
| V1 RPC | `rpc_v1_feed_bootstrap` | Live (web default) |
| V2 RPC | `rpc_v2_feed_bootstrap` args: `p_session_seed`, `p_rank_frozen_at`, `p_scan_cursor`, `p_cursor` | **Source + migration tests only** — not re-executed |
| Client mapping | `FeedRpcV2BootstrapRepository` | Source verified |
| Response | Shared `decodeFeedBootstrapV1` | Contract fixtures pass |
| Impressions | `rpc_v1_feed_record_impressions` | Migration contract test |
| iOS | `FeedBootstrapRepository.swift` rank branch | ON in production shipped flags |

**Previously documented issues:** MF-014 / P-09 web rank OFF vs iOS ON — **unchanged by design**.

---

## Impression recording audit

| Surface | Wired | Records today (default flags) |
|---------|-------|-------------------------------|
| Trade / copy / profile / achievement timeline cards | `FeedPostList` + `observeFeedImpression` | **No** |
| Clips pager active item | `MobileWebClipsPager` | **No** |
| Discovery rail / Stories | Not wired | **No** |

**Contract preserved:** 2s dwell, ≥50% visible (trades ≥240px height); dedupe per `kind|id`; tab hidden flushes queue; `feedImpressionActive` false off `/feed` or hidden document.

---

## V1/V2 fallback

On `rpc_v2_feed_bootstrap` failure: warn, `rotatingRankFallback: true`, v1 bootstrap with `cursor: null`, timeline **replace**, `markFeedRotatingV1Fallback`, page reset. **Does not** append v1 items onto v2 rank cursor — source verified.

---

## Refresh & scroll

| Action | Timeline | Scroll |
|--------|----------|--------|
| Pull-to-refresh | `forceRefresh` + impression flush if rank ON | Top implied |
| Profile / room / clip return | Session cache if same key | `scrollY` restore |
| Story viewer close | No full reload | Unchanged |
| Story publish | `reloadActiveStories` | Unchanged |
| Browser back | Next.js + session cache | Cached `scrollY` |

---

## Mutation reconciliation

Page-level `likesByPost` / `commentsByPost` + `persistFeedSnapshot`; events for trade delete/visibility; follow from rail triggers **following-only** feed refresh. **No** new engagement store. MF-007 consolidation remains Pass 3 (P3-Feed-002).

---

## Stories (15G/H carry-forward)

- `storiesByUser` passed to `FeedStoriesBar` — source verified.
- Bootstrap seeds `storiesSessionCache` on Following before parallel REST — source verified.
- Gaps unchanged: DM story entry, fixed 7s video timer.

---

## Clips & media (15E)

`feedReelMedia.test.ts` — poster-only list, single pager player, generation guard. Discovery cards — no players (15I).

---

## Discovery (15I / 15B)

`discoveryRailEligible` → `discoveryActive` on rail sections; no requests when hidden.

---

## Session isolation

`clearFeedSessionsForUser` on sign-out; `resetFeedRotatingSessionForUser` on feed reset; `persistFeedSnapshot` ignores stale `requestGeneration`.

---

## Performance (source-derived expectations)

| Metric | Expectation |
|--------|-------------|
| Initial authenticated load | 1× bootstrap RPC (page 0) |
| Stories (RPC path) | 0 extra REST until `feedReady` false branch avoided |
| Discovery (wide desktop) | ≤3 bounded REST/API calls when rail visible |
| Video players in timeline | 0 (pager owns 1 on reels filter) |
| Realtime on feed | Following-scoped INSERT (trades/posts/etc.), not bootstrap |
| Impression observers | 0 effective uploads with default flags |

**Not measured:** No authenticated browser trace in this package.

---

## Localized corrections

**None** — IMP-15B–15I did not introduce lifecycle regressions requiring feed-layer edits.

**Added:** `lib/feedLifecycleReadiness.test.ts` (readiness assertions only).

---

## Automated verification

| Suite | Result |
|-------|--------|
| `feedLifecycleReadiness.test.ts` | **Pass** (3) |
| `feedRotatingSession.test.ts` | **Pass** |
| `feedBootstrapContract.test.ts` | **Pass** |
| `feedBootstrap.phase4/5.test.ts` | **Pass** |
| `feedRotatingRank.migration.contract.test.ts` | **Pass** |
| `feedReelMedia.test.ts` | **Pass** |
| `feedDiscoverySections.test.ts` | **Fail** — import path missing `.ts` extension (pre-existing runner issue) |
| `feedSuggestedTraders.test.ts` | **Fail** — `demoMode` module resolve (pre-existing) |

`npm run build`: **Failed** — unrelated `ImportPageContent.tsx:260` (`account_number` undefined) — out of scope.

**Browser RTV:** **Not run**  
**Native iOS RTV:** **Not run**

---

## Pass 3 rotating ranking readiness matrix

| Capability | Web | Native | Evidence | Gap | Risk | Status |
|------------|-----|--------|----------|-----|------|--------|
| RPC v2 signature mapping | Wired | Wired | Source | Deployed SQL not re-verified here | High | Conditional |
| Response mapping | Shared decoder | Shared | Contract tests | — | Low | Ready |
| V1 fallback | Implemented | Similar | Source | RTV | Med | Conditional |
| Rank session + pagination | In-memory session | GRDB/store | Source | Session not in `feedSessionCache` | Med | Conditional |
| Chrono scan cursor | `setFeedScanCursor` | iOS store | Source | Remount gap | Med | Conditional |
| Impression recording | Wired, OFF | ON | Source | Staging RTV | High | Not ready (prod) |
| Impression dedupe | Client Set + RPC keys | iOS | Source | RTV | Med | Conditional |
| Filter isolation | Per-key cache | iOS | Source | — | Low | Ready |
| Cache isolation per user | Yes | Yes | phase4 test | — | Low | Ready |
| Auth grants | Unchanged | Unchanged | Migration tests | Staging verify | High | Conditional |
| Cross-platform order | Chrono v1 | Rotating v2 | MF-014 | Flag parity | High | Blocker for parity |
| Flag rollback | localStorage/env | Scheme | flags.ts | — | Low | Ready |
| Performance baseline | Documented | Audit docs | Source | Measured RTV | Med | Deferred |

---

## Proposed Pass 3 activation & rollback plan (plan only)

1. **Prerequisites:** IMP-15J PO approval; staged env with `feedRotatingRank=1` on **test web only**; confirm `rpc_v2_feed_bootstrap` grants and signature on staged DB (WP-060).
2. **Accounts:** Authorized testers with Following graph and mixed content types.
3. **Verify:** Page-0 order vs iOS; pagination 3+ pages; refresh (`forceNew` rank session); fallback by simulating v2 RPC failure; impressions with flag ON (dwell, dedupe, hidden tab).
4. **Regression:** 15E media, 15G stories, 15I rail, Trade Room live sessions.
5. **Performance:** Network waterfall — ≤1 bootstrap cold; no duplicate stories fetch.
6. **Rollback:** Set `NEXT_PUBLIC_BACKEND_V2_FEED_ROTATING_RANK=0` or localStorage clear; invalidate bootstrap cache; no code deploy required if only env toggled.
7. **Monitor:** RPC error rate, impression flush errors, feed empty-state spike.

**No activation performed in IMP-15J.**

---

## Protected dependency confirmation

No changes to: native iOS, migrations, RLS, RPC definitions, production flags, ranking/impression semantics, LiveKit/OBS, global palettes.

---

## Remaining blockers

| ID | Description |
|----|-------------|
| MF-014 | Web rank OFF vs iOS ON |
| P3-Feed-001 | Staging rank + impression RTV |
| IMP-15J-01 | Persist pagination cursor (+ rank session) in session snapshot for remount |
| IMP-15J-02 | Deployed `rpc_v2` contract verification on target environment |

---

## Carry-forward (15G/15H/15I)

P3-Feed-003/004/005/006 unchanged. Feed Pass 1 visual packages **complete**; **15K** not started per stop instruction.