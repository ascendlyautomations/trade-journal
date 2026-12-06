# Batch 3 C2 — Integration manifest (baseline `c368caba`)

Worktree: `/Users/TradeTraxs/Developer/trade-journal-batch3-c2` — **modified + untracked** vs baseline.

## 1. Independent room implementation

| File | Role |
|------|------|
| `lib/backendV2/tradeRoomsHomeContracts.ts` | Home RPC types |
| `lib/backendV2/tradeRoomsHomeBootstrapRepository.ts` | `rpc_v1_trade_rooms_home_bootstrap` |
| `lib/backendV2/tradeRoomsHomeBootstrapCache.ts` | Per-user cache |
| `lib/backendV2/tradeRoomsHomeBootstrapSingleFlight.ts` | Deduped fetch |
| `lib/backendV2/tradeRoomsHomeRpcCompat.ts` | Legacy shape adapters |
| `lib/backendV2/tradeRoomsHomeMemberRooms.ts` | Member list for community |
| `lib/backendV2/tradeRoomsHomeDiscovery.ts` | Popular rooms panel |
| `lib/backendV2/roomSectionMessageQuery.ts` | Section-scoped queries |
| `lib/backendV2/roomMessagePageMerge.ts` | Page merge |
| `lib/backendV2/roomMessagesPageRepository.ts` | Paginated room messages + membership gate |
| `lib/backendV2/roomMessageCommunityAdapter.ts` | Community UI adapter |
| `lib/backendV2/roomLiveChannelHub.ts` | Realtime refcount hub |
| `lib/backendV2/roomLiveSubscriptionRegistry.ts` | Subscription registry |
| `lib/backendV2/roomCommunityCacheInvalidation.ts` | Join/leave invalidation |
| `lib/backendV2/roomBootstrapRepository.ts` | Shared section filter (delta) |

**Consumers:** `app/community/page.tsx`, `lib/communityRoomLiveChannel.ts`, `PopularTradeRoomsPanel.tsx`.

## 2. Independent Activity implementation

| File | Role |
|------|------|
| `lib/backendV2/activityBootstrapRepository.ts` | `rpc_v1_activity_bootstrap` |
| `lib/backendV2/activityBootstrapCache.ts` | Cache |
| `lib/backendV2/activityBootstrapSingleFlight.ts` | Single-flight |
| `lib/backendV2/activityBootstrapFilters.ts` | Filter helpers |
| `lib/backendV2/activityBootstrapNotifications.ts` | Inbox loader for notifications page |

**Consumer:** `app/notifications/page.tsx`.

## 3. Voice and broadcast improvements

| File | Role |
|------|------|
| `lib/livekit/batch3-c2-voiceBroadcastLifecycle.test.ts` | Credential lifecycle / storage contracts |

**No changes** to `app/api/livekit/*` in this worktree.

## 4. Tests and verification scripts

| File | Command |
|------|---------|
| `lib/backendV2/batch3-c2.phase.test.ts` | `npm run test:batch3-c2` |
| `lib/backendV2/batch3-c2.integration.test.ts` | same |
| `lib/backendV2/batch3-c2-security.contract.test.ts` | `npm run test:batch3-c2-security` |
| `lib/backendV2/roomBootstrap.phaseF.test.ts` | phase F (standalone) |
| `supabase/staging/scripts/c2-001-verify.mjs` | `verify:c2-001` |
| `supabase/staging/scripts/c2-staging-rpc-verify.mjs` | `verify:c2-staging-rpc` |
| `supabase/staging/scripts/c2-staging-auth-verify.mjs` | `verify:c2-staging-auth` |
| `supabase/staging/scripts/lib/load-staging-env.mjs` | Staging env loader |

## 5. Shared feature flag changes

| File | Change |
|------|--------|
| `lib/backendV2/versioning.ts` | `tradeRoomsHome` RPC registry entry |
| `lib/backendV2/flags.ts` | **No default changes** — consumers read `rooms` / `activity` |

## 6. Shared cache / session integration requirements

| File | Batch 3 behavior | Merge note |
|------|------------------|------------|
| `lib/UserProfileProvider.tsx` | Clears activity, trade-rooms-home, room community on logout | **Reconcile with S2-005** `invalidateBackendV2SocialCaches` — single logout ordering |
| Room caches | User-scoped keys | Must survive account switch tests post-merge |

## 7. Messaging integration requirements (deferred)

- **S2-001:** inbox page, `rpc_v2_messaging_bootstrap` consumer, thread bootstrap UI, DM reconciliation.
- Baseline repos (`messagingBootstrapRepository`, etc.) **not** duplicated in Batch 3 tree.
- C2-003: wire messages route without double-fetch when V2 succeeds.

## 8. Notification and badge integration requirements

- Activity route uses RPC pagination when `backendV2.activity` ON; **does not** replace `useSocialNotificationUnreadCount`.
- `subscribeNotificationChanges` unchanged.
- Story-reply deep links: **S2-003** navigation contracts.

## 9. Batch 2 conflicts requiring reconciliation

| File | Risk |
|------|------|
| `app/community/page.tsx` | High — social + rooms surface |
| `lib/UserProfileProvider.tsx` | Medium — session + social cache hub |
| `app/notifications/page.tsx` | Medium |
| `lib/backendV2/versioning.ts` | Low |

## 10. Remaining changes dependent on S2-001 … S2-005

| ID | Blocks |
|----|--------|
| **S2-001** | C2-003 messaging inbox/thread cutover; messaging realtime single-owner (C2-005) |
| **S2-002** | None critical for rooms (profile parallel) |
| **S2-003** | Activity story-reply notification UX parity |
| **S2-004** | Optional explore room seeds for discovery staging proofs |
| **S2-005** | Unified social invalidation vs room invalidation on follow/logout |

## 11. Fallback safety (2025-12-04)

| Module | Change |
|--------|--------|
| `roomRpcCompat.ts` | `isBackendV2AuthorizationError` |
| `tradeRoomsHomeMemberRooms.ts` / `tradeRoomsHomeDiscovery.ts` | No legacy fallback on auth deny |
| `activityBootstrapRepository.ts` | Explicit auth rethrow before legacy |
| `batch3-c2-fallback-safety.test.ts` | Regression tests |

## 12. Docs (untracked)

`115`, `116` (this file), `117`, `118-batch-3-c2-integration-readiness.md`.

## 12. Excluded from integration commit

`.env.local`, `supabase/staging/.env.local`, `supabase/staging/fixtures/.credentials.local.json`, persistent fixture SQL apply artifacts.