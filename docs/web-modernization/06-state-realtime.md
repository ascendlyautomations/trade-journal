# Audit 06 — State, Caching & Realtime Architecture

**Date:** 2025-11-30  
**Status:** Complete (investigation-only)

| Companion | Purpose |
|-----------|---------|
| [06-state-ownership.md](./06-state-ownership.md) | Providers, caches, overlaps |
| [06-realtime-inventory.md](./06-realtime-inventory.md) | Subscription inventory RT-### |
| [06-mutation-impact-matrix.md](./06-mutation-impact-matrix.md) | SM-### mutation propagation |

**Builds on:** Audits 01–05 (no repeated RPC catalog, perf HAR, or UI audit).

---

## Executive summary

TradeTraxs Web already implements **significant** state infrastructure: module-level **`appDataCache`**, **backend V2 bootstrap caches** on `globalThis`, ref-counted **notification realtime**, broker import **postgres_changes**, and extensive **sign-out cascade** in `UserProfileProvider`. Gaps versus native iOS center on **(1)** split journal data paths (REST trade cache vs dashboard RPC), **(2)** **distributed** Supabase channels versus iOS `RealtimeHub`, **(3)** **feed engagement state** fragmented across page state + session caches + five feed channels, and **(4)** **no multi-tab coordination**.

**Central RealtimeHub on web?** **Partially justified** — adopt **coordinator modules with ref-counting** for session-lifetime and feed channels; **not** a single god-object remounting with tab switches (Next.js route model differs from iOS retained tabs).

**Highest-impact fixes (web-only):**

1. Unify journal invalidation when enabling Analytics V3 / dashboard bootstrap (**SM-001**, **ST-001**).
2. Extract **feed engagement patch** layer (likes/saves/counts) (**ST-004**, **SM-020**).
3. Complete **`messageThreads`** bootstrap + `messagingInboxLocalPatch` as single unread writer (**SM-031**).
4. Merge feed realtime channels behind ref-counted manager (**ST-011**, RT-004–008).
5. Document and enforce **request generation** for account/filter changes (extend `billingEntitlementClient` pattern).

**Blocked on backend:** New `postgres_changes` publications (`realtimePublicationPolicy` candidates), RPC contract changes.

---

## 1. iOS principles → web adoption

| iOS principle (ARCHITECTURE) | Web equivalent today | Adopt? |
|------------------------------|----------------------|--------|
| Stale-while-revalidate | `appDataCache` stale ms; bootstrap caches | ✅ extend |
| One repository per aggregate | backendV2 repositories (partial) | ✅ wire flags |
| RealtimeHub single owner | Distributed channels | ⚠ hybrid coordinators |
| Retained tab roots | Client navigation remounts routes | Browser: cache-first + scroll restore |
| EngagementStore | Page-local maps | **Consolidate** |
| BadgeStore single writer | `sessionBootstrapCache.patchSessionBadges` + patches | ✅ when session ON |
| Disk-first paint | Native silent cache; web limited | Capacitor + memory caches |
| No full trade history on launch | `INITIAL_TRADES_LIMIT` | ✅ trades page violates with `fullHistory` (Audit 04) |

**Do not port:** SwiftData, GRDB, Keychain token store (Supabase JS storage suffices).

---

## 2. Target architecture (web-specific)

```mermaid
flowchart TB
  subgraph session [Session scope — app lifetime]
    UP[UserProfileProvider]
    SB[sessionBootstrapCache]
    ADC[appDataCache trades accounts]
    NR[notificationRealtime ref-count]
    BR[broker trades RT bridge]
  end
  subgraph feature [Feature scope — route lifetime]
    FB[feedBootstrapCache + FeedRealtimeMgr]
    MSG[messagingBootstrap + thread cache]
    RM[roomBootstrap + roomLiveChannel]
  end
  subgraph mutation [Mutation layer]
    OPT[optimisticMutation / socialMutationEpoch]
    INV[targeted invalidation helpers]
  end
  UP --> SB
  UP --> ADC
  mutation --> ADC
  mutation --> FB
  mutation --> MSG
  RT[N postgres_changes] --> ADC
  RT --> FB
  RT --> MSG
  RT --> RM
  NR --> SB
```

### Ownership rules (proposed)

1. **Session owner:** `UserProfileProvider` remains auth + sign-out orchestrator; **do not** add parallel auth context.
2. **Badge owner:** `sessionBootstrapCache` when `session` flag ON; else legacy fetches (deprecate).
3. **Journal owner:** `dashboardBootstrapCache` + analytics RPC when flags ON; **`appDataCache`** for trade lists/edits only — not dashboard metrics source.
4. **Engagement owner:** new `lib/engagement/feedEngagementStore.ts` (module + `useSyncExternalStore`) fed by optimistic + RT patches — **no new npm state library**.
5. **Realtime:** coordinators expose `acquire(userId|roomId)` / `release()`; map to existing channel names (contract preservation).

### Cached-first navigation

| Navigation | Current **S** | Target |
|------------|---------------|--------|
| Return to dashboard | Shows cached trades if warm; may show loading if `invalidated` | Show bootstrap snapshot + background refresh |
| Return to trades | `useCachedTrades` immediate | Keep; drop forced skeleton if cache hit |
| Feed | bootstrap cache read in V2 path | Paint page 1 from cache; RT patch rows |
| Messages inbox | messaging bootstrap when flag ON | Same; avoid full reload on mark-read |
| Browser refresh | All memory caches cold except localStorage auth | Accept; optional persist feed page 1 later **A** low priority |
| Second tab | Independent memory **ST-008** | Optional `BroadcastChannel` auth sign-out only |
| Resize mobile↔desktop | Same React state **S** | No extra fetch on breakpoint alone |

---

## 3. Cache lifecycle (extends Audit 03)

| Domain | Key | Scoping | Freshness | Eviction | Sign-out |
|--------|-----|---------|-----------|----------|----------|
| Trades | `userId` | user | 5m stale; `invalidated` flag | `clearAppDataCache` | ✅ |
| Accounts | `userId` | user | same | same | ✅ |
| Session bootstrap | `userId` | user | until invalidate | clear | ✅ |
| Feed bootstrap | composite key | user+filter+cursor | soft TTL implicit on refetch | per-user clear | ✅ |
| Thread bootstrap | conversation id | user+conv | single-flight | clearConversationThreadCache | ✅ |
| Trading prefs | userId | user | save bump | bundle cache | ✅ |
| Profile bootstrap | profile id | public | **M** TTL | invalidate helpers | partial |

**Risks:**

| ID | Finding | Verify |
|----|---------|--------|
| **ST-020** | `invalidateTradesCache` marks stale but does not clear — screens must refetch; some may not listen | S+M |
| **ST-021** | `brokerPatchesByUser` race merging during in-flight loads — mitigated in cache **S** tests | S |
| **ST-022** | Older analytics history fetch overwriting newer — `analyticsHistoryInFlight` Map **S** | S |
| **ST-023** | Filter change without abort on trades page — **M** rapid filter clicks | M |

---

## 4. Mutation propagation (summary)

Full matrix: [06-mutation-impact-matrix.md](./06-mutation-impact-matrix.md).

**Patterns to preserve:**

- `deleteTrade` cache + feed unlink + `notifyTradeDeleted` (**Y**)
- `messagingInboxLocalPatch` + `patchSessionBadges` (**Y**)
- `optimisticMutation` + `socialMutationEpoch` for likes (**Y**)
- `prependTradeInCache` on manual save (**P** without dashboard V3)

**Gaps:** Like from modal → feed row without navigation (**P** **SM-020**); iOS trade added → web dashboard re-aggregate (**M** **SM-010**).

---

## 5. Realtime architecture recommendation

See [06-realtime-inventory.md](./06-realtime-inventory.md). Decision **ST-014**:

| Approach | Verdict |
|----------|---------|
| Full iOS RealtimeHub clone | ❌ Overkill for Next route lifetimes |
| Status quo | ⚠️ channel sprawl on feed |
| **Session ref-count + feature coordinators** | ✅ Recommended |

**Acceptance (future RTV):** `getChannels().length` on feed ≤ 6 including notifications; no duplicate topics after thread remount.

---

## 6. Cross-platform synchronization

| Event | Web mechanism | Immediate? | Notes |
|-------|---------------|------------|-------|
| Broker import trade | RT-003 | **Y** patch | Filtered to broker sources |
| Manual trade on iOS | RT-003 fires | **P** — patch applies but dashboard may not recompute | V3 bootstrap refresh |
| DM received | RT-013 | **Y** if thread open | Inbox via RT-012 |
| DM read on iOS | postgres member/read | **P** | Bootstrap refresh or RT **M** |
| Post like other device | feed RT | **Y** if on feed | |
| Story publish | No RT | **N** | Refresh on focus/bootstrap **SM-025** |
| Broadcast start | RT + LiveKit | **P** | Poll on visibility |
| Subscription change | profile RT / Stripe | **Y** | UserProfileProvider |
| Privacy change | partial | **P** | **M** |

**Strategy:** Prefer **targeted patch** > **invalidate flag** > **full bootstrap** > **full history reload** (aligns Audit 03).

---

## 7. Optimistic updates

| Suitable **OPT** | Server-first |
|------------------|--------------|
| Likes, saves, reactions, vault | Billing, broker OAuth |
| Outbound DM (deduped) | Trade delete confirm |
| Follow (with epoch guard) | CSV import batches |
| Mark-read UI affordance | Moderation |

**Utilities:** `lib/optimisticMutation.ts`, `lib/socialMutationEpoch.ts`, `lib/optimisticMessage.ts`, `messageReactionToggle.ts`.

**Risk **ST-024**:** Realtime double-apply if optimistic + insert not deduped — existing dedupe in optimistic message helpers **S**; RTV on rapid like spam **M**.

---

## 8. Browser lifecycle & multi-tab

| Concern | Implementation **S** | Gap |
|---------|---------------------|-----|
| Page visibility | messages, feed, check-in, broadcast, community unread | Inconsistent coverage |
| Focus refresh | partial | No global policy |
| `BroadcastChannel` | **none** | Sign-out multi-tab **ST-008** |
| `storage` event | auth session | **M** |
| AbortController | backendV2 RPC tests; limited in pages | Extend for navigations **ST-025** |
| Mobile suspend | NativeSessionPersistence | Web **M** |

**Recommendation:** Minimal `BroadcastChannel('tradetraxs-auth')` on sign-out only — **only if** RTV confirms stale tab issue (**ST-008**).

---

## 9. Analytics invalidation (V3 / Calendar V2)

Coordinate with [03-data-architecture.md](./03-data-architecture.md).

| Trigger | Invalidate | Avoid |
|---------|------------|-------|
| Trade CRUD | `dashboardBootstrapCache` entry; revision check RPC | `fullHistory` refetch |
| Account switch | account filter context + bootstrap key | clear entire `appDataCache` unless user change |
| Date range change | UI state only; new RPC args | client full recompute |
| Rules save | `tradingPreferenceBundleCache` + analytics revision | downloading all trades |
| Broker import batch | bootstrap refresh + trades window | blocking UI spinner |

**iOS revision repair:** Browser equivalent = `rpc_v1_analytics_revision` + compare to cached revision id **A** — wire when V3 enabled; types exist in `database.types.ts` **S**.

---

## 10. Messaging & engagement (deep dive)

### Messaging

| Piece | Owner | Issue |
|-------|-------|-------|
| Inbox list | `messagingBootstrapCache` / session | Dual path when flag OFF |
| Unread totals | bootstrap + `sessionBootstrapCache` | Must use local patch after read |
| Thread body | `conversationThreadBootstrapCache` | Pagination cursors **S** |
| Navbar badge | `patchSessionBadges` | Competes with legacy fetch **M** |

**Target:** One **MessagingState** module reading bootstrap cache; thread page writes through repository apply helpers (`conversationThreadBootstrapApply.ts` **S**).

### Engagement

Feed page holds `likesByPost`, `likeBusyRef`, merges RT events — high bug surface (**ST-003**). **VaultProvider** separate optimistic saves.

**Target:** `engagementStore` keyed by `contentType:contentId` with:

- merge from bootstrap engagement maps
- apply `toggleContentLike` optimistic
- apply RT handlers once (coordinator feeds events)

**Do not** reset feed pagination on like (**feedRotatingRank** — Audit 03 reference).

---

## 11. Desktop / mobile state sharing

**Verified:** `MobileWeb*` components consume parent hooks (`useCachedTrades`, dashboard page state) — **no separate Supabase clients** per Audit 03/05.

**Breakpoint resize:** React state preserved; no `MobileWebViewport` remount of data hooks **S**. Risk: desktop-only effects may subscribe RT when hidden **M**.

---

## 12. Race conditions & recovery

| Scenario | Mitigation today | Gap |
|----------|------------------|-----|
| Sign-out during fetch | UserProfileProvider clears caches | In-flight requests may still resolve **ST-026** **M** |
| Account filter rapid change | — | **ST-023** |
| Concurrent trade saves | server authoritative | cache prepend order OK **S** |
| Broker patch during window load | `brokerPatchesByUser` | Tested **S** |
| Optimistic rollback stale | `socialMutationEpoch` | Extend to other domains |
| Realtime before optimistic ack | message dedupe | **M** |
| Pagination load more while filter changes | — | **M** on trades/community |

**Recovery patterns:** Mark cache `invalidated` + show stale data with subtle refresh (SWR); bounded retry on idempotent reads only (iOS networking rules).

---

## 13. Prioritized findings

| ID | Summary | Severity |
|----|---------|----------|
| ST-001 | Dual journal truth (trades cache vs dashboard bootstrap) | P0 |
| ST-003 | Feed engagement fragmented | P0 |
| ST-008 | Multi-tab sign-out / cache | P1 |
| ST-011 | Five feed realtime channels | P1 |
| ST-012 | Broker RT receives all trade events | P2 |
| ST-014 | Need coordinators not full hub | P1 design |
| ST-020 | invalidateTradesCache soft invalidate | P1 |
| SM-001 | Trade mutate ↔ dashboard stale | P0 |
| SM-020 | Like cross-surface | P0 |
| SM-031 | Unread single writer | P0 |
| SM-025 | Stories no RT | P2 product |

---

## 14. Implementation bundles

| Bundle | Prereq | Scope | Risk | Acceptance |
|--------|--------|-------|------|------------|
| **SR-B1** Session & auth cleanup | none | Document + harden sign-out order | Low | RTV sign-out clears channels |
| **SR-B2** Journal invalidation | Audit 03 analytics flags | Trade mutate helpers → bootstrap + revision | Med | Dashboard matches iOS after edit **M** |
| **SR-B3** Cached-first navigation | B2 partial | Skeleton only on cold miss | Low | No flash on back nav |
| **SR-B4** Feed engagement store | none | Extract from feed/page | High | Modal like updates row |
| **SR-B5** Feed realtime coordinator | B4 | Ref-count RT-004–008 | Med | ≤6 channels |
| **SR-B6** Messaging reconciliation | `messageThreads` ON | Bootstrap + patches only | Med | Unread stable |
| **SR-B7** Room sync | room V2 | community decomposition support | High | RTV room send |
| **SR-B8** Browser lifecycle | none | visibility refresh policy table | Low | Tab background recovery |
| **SR-B9** Race hardening | B2 | AbortController on route params | Med | Filter race tests |
| **SR-B10** Multi-tab auth | RTV proves need | BroadcastChannel sign-out | Low | Tab B logs out |

**Native iOS protection:** No RPC/publication renames; channel topic strings stable for any hub refactor.

**Rollback:** Feature flags already gate V2 repositories; engagement store behind optional import path.

---

## 15. Regression test scenarios (targeted RTV)

Build on [04-runtime-verification.md](./04-runtime-verification.md).

| # | Scenario | Pass criteria |
|---|----------|---------------|
| R1 | Dashboard → trades → back | Trades visible <200ms from cache; no full-page skeleton |
| R2 | Add trade → dashboard | Metric updates without hard refresh (post B2) |
| R3 | Delete trade with linked reel | Feed unlinks without reload |
| R4 | Like post in modal | Feed row count updates (post B4) |
| R5 | Send DM | Optimistic bubble; no duplicate after RT |
| R6 | Mark read | Navbar + inbox agree |
| R7 | Broker import (staging) | Row appears without manual refresh |
| R8 | Leave feed route | Feed channels removed **M** |
| R9 | Sign out | `getChannels().length` → 0 **M** |
| R10 | Two tabs sign out | Both sessions cleared (post B10 or document limitation) |
| R11 | Account filter rapid toggle | No stale list from old request (post B9) |
| R12 | iOS adds trade, web dashboard open | Bootstrap or cache updates **M** |
| R13 | Resize 390↔1440 | No duplicate fetch **M** |
| R14 | Failed like | UI reverts; epoch prevents stale rollback |

**Blockers:** Staging JWT, second device/iOS, Playwright absent (Audit 04).

---

## 16. Verified vs unverified

| Verified (source) | Unverified |
|-------------------|------------|
| Provider tree, sign-out cascade | Multi-tab behavior |
| Realtime file inventory | Runtime channel counts |
| appDataCache invalidation semantics | Dashboard live re-aggregate |
| notificationRealtime ref-count | Every modal engagement path |
| messaging local patch | Full `messageThreads` prod flag state |
| optimistic helpers exist | Room optimistic send |
| No BroadcastChannel | iOS↔web simultaneous trade edit |

---

## 17. Executive closing (audit brief)

1. **Widest ownership problems:** Split journal data (**ST-001**), fragmented feed engagement (**ST-003**), messaging unread dual paths (**SM-031**).
2. **Mutations risking stale UI:** Trade CRUD without V3 bootstrap refresh (**SM-001**), likes across surfaces (**SM-020**), stories cross-device (**SM-025**), copy trading (**SM-006** **M**).
3. **Centralized Realtime:** **Hybrid coordinators + ref-count**, not a monolithic hub (**ST-014**).
4. **Preserve:** `appDataCache` mutation API, backendV2 bootstrap caches, `notificationRealtime`, broker RT bridge, `messagingInboxLocalPatch`, `optimisticMutation` stack, sign-out cascade.
5. **Analytics refresh:** Revision RPC + bootstrap invalidation; never `fullHistory` for chart refresh (**SM-060**).
6. **Foundational first:** SR-B1/B2 session + journal invalidation before SR-B4 engagement UI.
7. **Web-only:** Engagement store, feed RT coordinator, visibility policy, abort on navigation, optional BroadcastChannel.
8. **Unverified:** Runtime channel counts, multi-tab, cross-device trade/dashboard, several **M** matrix cells.

---

## Product / backend approval

- Adding tables to `supabase_realtime` (`REALTIME_PUBLICATION_CANDIDATE_TABLES`).
- Any new `postgres_changes` filter requiring migration.
- Changing channel topic naming (would affect running clients).