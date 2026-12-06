# Phase 2 — State ownership and realtime consolidation plan

**Date:** 2025-12-04  
**Inputs:** [06-state-ownership](./06-state-ownership.md), [06-mutation-impact-matrix](./06-mutation-impact-matrix.md), [06-realtime-inventory](./06-realtime-inventory.md) — **revalidated against current source**, not reproduced.

---

## Target web architecture (Next.js-aligned)

```
Auth session (Supabase client)
    → Session bootstrap single-flight (flag ON)
    → UserProfileProvider (thin: auth user id + sign-out orchestration)
    → Domain stores (React context + module caches)
         journal: analytics loader OR trades list RPC cache (mutually exclusive modes)
         social: feed bootstrap cache + normalized engagement map
         messaging: messaging bootstrap + per-thread cache
    → Realtime hub (one channel per table family, refcounted)
```

**No new state library** unless a package proves dedupe/normalization cannot be done with existing `useSyncExternalStore` + module maps ([00-protection-rules](./00-protection-rules.md)).

---

## Domain ownership matrix

| Domain | Authoritative owner today (web) | Duplicate owners | iOS reference | Phase 2 owner |
|--------|--------------------------------|------------------|---------------|---------------|
| Session + profile core | `UserProfileProvider` | `sessionBootstrapCache`, `userBootstrapCache`, navbar prefetch | Session bootstrap RPC | **`sessionBootstrapCache`** when flag ON; provider delegates |
| Entitlements / Pro | `BillingEntitlementProvider` + profile columns | Stripe reconcile events | Session + billing service | Single snapshot from session bootstrap + billing reconcile hook |
| Selected trading account | localStorage + dashboard state | Per-page filters | Account selection store | **`lib/selectedTradingAccount.ts`** (exists) — subscribe from one hook |
| Dashboard analytics | `appDataCache` + `useDashboardAnalytics` | `dashboardBootstrapCache` (window only) | Analytics V3 repo | **`lib/analytics/dashboardLoader`** (new module) consumes V3 RPC |
| Trade collections | `appDataCache` `fullHistory` | Per-route `ensureTradesLoaded` | `trades_list_bootstrap_v2` | RPC list cache keyed by `(user, account, filter hash)` |
| Trade detail | `appDataCache` row + owner read RPC | Edit form local state | Trade summary JSON | Owner read RPC + normalized trade entity cache |
| Calendar | `appDataCache` trades | Scorecard shared cache | Calendar V2 daily range | Analytics daily range loader |
| Profile stats | `profile_statistics_bootstrap` call | Client rollups on owner profile | Profile analytics v2 | RPC tab loaders when `profile` ON |
| Feed | `feedBootstrapRepository` | Engagement REST patches | Feed v2 + impressions | Keep repository; add normalized `postId → counts` |
| Likes / saves | `VaultProvider`, engagement helpers | Optimistic per component | Interaction repo | Central optimistic map + RPC invalidate |
| Stories | `activeStories.ts` | Feed rail duplicate | Viewer stories RPC | Single `viewer_active_stories` cache |
| Messaging | `messagingBootstrapRepository` | Legacy thread fetch | v2 bootstrap + thread RPC | Enable `messageThreads`; inbox unread from bootstrap |
| Notifications / activity | **None wired** | Navbar badge partial | Activity bootstrap | Wire `activity` flag + share unread with messages bootstrap |
| Rooms | Community partial | — | Room bootstrap | `rooms` flag + room entity cache |
| Payouts / expenses | Page-local fetch + IMP-18 | `fullHistory` for analyst | Prop firm bootstrap subset | Invalidate on prop firm / payout mutations via matrix |
| Achievements | Activity + profile tabs | — | Profile tab RPC | Activity bootstrap achievements filter |

---

## Cache isolation requirements

| Dimension | Must isolate | Mechanism |
|-----------|--------------|-----------|
| User A vs B | All module caches | Clear on `signOut` (**S** UserProfileProvider) — audit for leaks (SM-*) |
| Account filter change | Analytics + list + calendar | Key includes `accountId` + `mode` |
| Entitlement downgrade | Pro-gated RPC results | Drop caches on entitlement revision event |
| Logout | Everything | Existing `clearAllSessionUserDataCaches` — extend for new loaders |
| Cross-tab | Session | Supabase auth storage; bootstrap cache sessionStorage per tab OK if documented |

---

## Realtime consolidation

### Current web issues (**S** / historical **H**)

- Multiple `postgres_changes` subscriptions on `trades` (broker bridge + pages).
- Profile/follow counts may update without feed engagement sync.
- No analytics revision listener equivalent to iOS `analyticsRevisionRepair`.

### Plan

| Channel | Consolidate to | Subscribers |
|---------|--------------|-------------|
| `trades` | `BrokerImportedTradesRealtimeBridge` only | Invalidate list cache + analytics revision bump |
| `messages` / `notifications` | Single hub after messaging bootstrap | Inbox + navbar badges |
| `user_analytics_state` | Optional when `analyticsRealtime` parity desired | Dashboard + calendar loaders refresh |

**Do not add** parallel channels if iOS already uses shared tables — match table list from [06-realtime-inventory](./06-realtime-inventory.md).

---

## Mutation propagation (high-traffic)

| Mutation | Writer | Optimistic | Invalidate today | Gap vs iOS |
|----------|--------|------------|------------------|------------|
| Create/edit/delete trade | Supabase insert/update | Partial list | `appDataCache` mark stale | Dashboard/calendar/profile **no V3 refresh** |
| Like/save post | RPC/REST | Vault optimistic | Feed card local | Other surfaces manual refresh (**H**) |
| Send DM | messages insert | Thread UI | Partial | Unread counts if bootstrap not refreshed |
| Mark notifications read | varies | — | Navbar | Activity route stale |
| Payout / expense | forms | — | Prop firm page | Analytics totals client-derived |
| Pin profile trade | RPC | — | Profile tab | Feed/profile drift (**H** IMP-14E) |

**Phase 2 deliverable:** Extend [06-mutation-impact-matrix](./06-mutation-impact-matrix.md) with V3 loader invalidation column — implementation package P2-004.

---

## Manual refresh gaps (web worse than iOS)

1. Dashboard after trade edit without navigation (**MF-001**).
2. Calendar month after broker import (trade cache eventually consistent only).
3. Activity page (no bootstrap).
4. Profile trades tab when `profile` flag OFF.

---

## Acceptance criteria (state package)

- One session network call per login when `session` ON (deduped).
- Dashboard does not call `fullHistory` when analytics V3 ON.
- Logout clears new loader caches.
- Realtime subscription count ≤ iOS-equivalent table set per logged-in user (measure in P2-007).