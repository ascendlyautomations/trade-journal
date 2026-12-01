# Audit 06 — Mutation Impact Matrix

**Date:** 2025-11-30  
**Legend:** Propagation **Y** yes · **P** partial · **N** no · **RT** realtime · **INV** invalidate · **OPT** optimistic · **V** verification

Handlers are representative — see source paths for branches and flags.

---

## Journal & analytics

| Mutation | Handler (primary) | Affected caches | Screens | RT event | Current propagation | Recommended | Optimistic | Risk ID |
|----------|-------------------|-----------------|---------|----------|---------------------|-------------|------------|---------|
| Add manual trade | `saveManualTrade.ts` | `prependTradeInCache` | Dashboard, trades, calendar | Optional self RT | **P** — cache updated; dashboard may recompute client-side | + `invalidateTradesCache` mark stale; bump analytics revision RPC when V3 ON | **N** (server row first) | **SM-001** |
| Edit trade | trade update flows | `upsertTradeInCache` | detail, lists | — | **P** | Same + trade detail cache | **N** | **SM-001** |
| Delete trade | `deleteTrade.ts` | remove + feed session patch | all journal + feed unlink | — | **Y** social unlink helpers | Keep; add dashboard bootstrap patch when flag ON | **N** | **SM-002** |
| CSV / batch import | import flows | `invalidateTradesCache` / reload | dashboard, trades | — | **P** | Broker RT for server imports; manual import must invalidate | **N** | **SM-003** |
| Broker sync insert | server worker | `applyBrokerImportedTradeToCache` | dashboard | **RT-003** trades | **Y** for imports | ensureTradesLoaded when window incomplete | **N** | **SM-004** |
| Create/edit account | `tradingAccounts.ts` | `invalidateAccountsCache` | dashboard dropdowns | — | **P** | Patch accounts cache row | **N** | **SM-005** |
| Archive/delete account | account mutations | accounts invalidate | filters | — | **P** | Cascade trade visibility rules | **N** | **SM-005** |
| Copy trading group edit | `copyTradingGroups.ts` | group caches | dashboard copy stats | — | **N** **M** | Targeted invalidate | **N** | **SM-006** **M** |
| Trading rules save | `tradingPreferencesStore.ts` | `tradingPreferenceBundleCache` | scorecard, psychology | revision row | **Y** bundle | Use `rpc_v1_analytics_revision` when V3 | **N** | **SM-007** |
| Daily check-in | check-in RPC | `dailyCheckIn/sessionCache` | dashboard psych widgets | — | **Y** session | visibility refresh | **OPT** possible | **SM-008** |
| Payout CRUD | `accountPayoutEntry.ts`, prop firm | prop firm bootstrap | prop firm, dashboard | — | **P** **M** | propFirm bootstrap invalidate | **N** | **SM-009** **M** |
| Prop expense CRUD | `propFirmExpenses.ts` | local refetch | prop firm page | — | **P** **M** | shared invalidate helper | **N** | **SM-009** |

**Cross-screen stale hotspots:** Dashboard metrics without V3 still derived from full/partial trade cache — edit on iOS while web dashboard open: **depends on RT-003** (all trades events) but UI may not re-aggregate without listener **SM-010** **M**.

---

## Social & engagement

| Mutation | Handler | Caches | Screens | RT | Current | Recommended | OPT | Risk |
|----------|---------|--------|---------|-----|---------|-------------|-----|------|
| Like post/reel/achievement | `toggleContentLike.ts`, `reelEngagement.ts` | feed session, page maps | feed, profile, modal | RT-004–009 | **P** — optimistic + RT | Central engagement patch + `socialMutationEpoch` | **Y** | **SM-020** |
| Comment / reply | comment APIs | feed counts | feed, modal | inserts via RT | **P** | patch session | partial OPT | **SM-021** |
| Save/unsave (vault) | `VaultProvider` | vault provider state | vault, feed | — | **Y** local | sync feed saved state | **Y** | **SM-022** |
| Follow/unfollow | `followActions.ts` | profile caches | profile, feed recs | — | **P** | invalidate profile bootstrap | **OPT** | **SM-023** |
| Create/delete post | compose flows | feed bootstrap?, session | feed, profile | RT inserts | **P** | patch bootstrap page 1 | **N** | **SM-024** |
| Story create/delete | story flows | stories session | feed bar | **no stories RT** | **N** cross-device | poll on visibility / bootstrap refresh | **N** | **SM-025** |
| Profile edit | settings sync | profile bootstrap, session | profile, settings | profile RT | **Y** partial | `patchSessionProfileSlice` + invalidate | **N** | **SM-026** |
| Privacy toggle | settings | feed visibility | feed, profile stats | — | **P** **M** | public revision RPC | **N** | **SM-027** **M** |

---

## Messaging

| Mutation | Handler | Caches | Screens | RT | Current | Recommended | OPT | Risk |
|----------|---------|--------|---------|-----|---------|-------------|-----|------|
| Send message | thread send + `optimisticMessage.ts` | thread cache | thread, inbox | RT-013 | **Y** with dedupe | Keep dedupe rules | **Y** | **SM-030** |
| Mark read | `conversationThreadReadLifecycle` | messaging bootstrap, session, badges | inbox, navbar | — | **Y** via local patch | Enable with `messageThreads` flag everywhere | **N** | **SM-031** |
| Reaction toggle | `messageReactionToggle.ts` | thread rows | thread | RT | **Y** OPT | reconciliation | **Y** | **SM-032** |
| Group metadata | group APIs | bootstrap + thread | thread header | RT members | **P** **M** | patch bootstrap row | **N** | **SM-033** **M** |

---

## Trade rooms

| Mutation | Handler | Caches | Screens | RT | Current | Recommended | OPT | Risk |
|----------|---------|--------|---------|-----|---------|-------------|-----|------|
| Send room message | community send | room session | community, room | RT-014 | **Y** | keep | **OPT** **M** | **SM-040** |
| Join/leave room | membership RPCs | room bootstrap | community list | candidate tables | **P** | bootstrap invalidate | **N** | **SM-041** |
| Broadcast start/stop | LiveKit + Supabase | `tradeRoomBroadcastStore` | room, community | RT broadcast row | **P** | visibility poll exists | **N** | **SM-042** |
| Ban/moderation | mod tools | room session | room | — | **P** **M** | targeted | **N** | **SM-043** **M** |

---

## Account & subscription

| Mutation | Handler | Global state | Current | Recommended | Risk |
|----------|---------|--------------|---------|-------------|------|
| Stripe checkout | `stripeReconciliation` | profile pro fields, billing provider | **Y** event-driven | keep | **SM-050** |
| Sign out | `UserProfileProvider` | all caches | **Y** cascade | keep; add multi-tab note | **ST-008** |
| Appearance | `webAppearance.ts` | DOM attr | **Y** | N/A | — |
| Broker connect | OAuth flows | settings + import queues | **P** | refresh getting started signals | **SM-051** |
| Onboarding complete | profile update | session bootstrap | **P** | reload bootstrap | **SM-052** |

---

## Analytics revision (V3 readiness)

| Mutation | Bumps revision? (server) | Web client today | Target (Audit 03) |
|----------|--------------------------|------------------|-------------------|
| Trade CRUD | yes (via triggers/RPC) | Client recalc from trades cache | RPC snapshot invalidation |
| Rules change | preference revisions | bundle cache invalidate | `rpc_v1_analytics_revision` poll **S** types exist |
| Import batch | yes | partial | dashboard bootstrap refresh |
| Copy trading | **M** | **M** | targeted RPC |

**Rule:** Do not refetch `fullHistory` for analytics refresh — use revision + bootstrap patch (**SM-060**, ties Audit 04 RF-001).

---

## Matrix usage

Implementation tickets should cite **SM-###** and update propagation column after RTV. Priority fixes:

1. **SM-001 / SM-010** — trade mutations ↔ dashboard coherence (V3 + invalidation).
2. **SM-020** — engagement consistency feed ↔ modal ↔ profile.
3. **SM-031** — messaging unread single writer (bootstrap + navbar).
4. **SM-025** — stories cross-device without publication change (visibility/bootstrap only).