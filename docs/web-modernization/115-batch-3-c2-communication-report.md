# Batch 3 — Communication and Trade Rooms Backend (C2)

**Updated:** 2025-12-04 (integration readiness — fallback safety)  
**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-batch3-c2`  
**Branch:** `batch3/c2-communication-rooms`  
**Baseline:** `c368caba099a243dcc77091381dcdcce1c669147`

---

## 1. Functional integration (not repository-only)

| Package | Application wiring |
|---------|-------------------|
| **C2-001B** | `app/community/page.tsx` uses `fetchMemberRoomsForCommunity` (home RPC when `backendV2.rooms` ON). `PopularTradeRoomsPanel` uses `fetchPopularTradeRoomsViaHomeBootstrap`. |
| **C2-001C** | `fetchRoomMessages` / `loadOlderRoomMessages` use `loadRoomMessagesFirstPage` / `loadOlderRoomMessagesPage` + shared cache keys. |
| **C2-001D** | `subscribeCommunityRoomLiveChannel` → refcount hub `roomLiveChannelHub.ts` (deferred teardown, per-viewer+room). |
| **C2-001E** | `invalidateRoomCommunityOnMembershipChange` on join/leave; legacy sidebar refresh with `force` after join. |
| **C2-004B** | `app/notifications/page.tsx` uses `loadInboxNotificationsForUser` when `backendV2.activity` ON (cursor pagination, no 200-cap truncation on RPC path). |
| **C2-002B** | `lib/livekit/batch3-c2-voiceBroadcastLifecycle.test.ts` — client lifecycle + credential storage checks (mock/source). |
| **C2-003** | Handoff only — see §11. |
| **C2-005** | Logout: `UserProfileProvider` clears activity, trade-rooms-home, room community caches. |
| **C2-008** | Authorization contract tests, staging JWT probes, security acceptance doc — no RLS/BFF changes. |

Detail manifest: `116-batch-3-c2-integration-manifest.md`. Security: `117-batch-3-c2-008-security-acceptance.md`. Readiness: `118-batch-3-c2-integration-readiness.md`.

---

## 2. Staging runtime

| Check | Result |
|-------|--------|
| `.env.local` + `supabase/staging/.env.local` | Copied from authorized main-tree staging config (gitignored) |
| Project ref lock | `vasclfbyzwlhngbiwiaq` verified |
| Production block | `TRADETRAXS_BLOCK_PRODUCTION_SUPABASE=1` |
| Dev port | `PORT=3001` |
| External integrations | Disabled per staging env |

---

## 3. Authenticated staging RPC results (wp000e primary_pro, anon JWT)

| RPC | Result | Notes |
|-----|--------|-------|
| `rpc_v1_trade_rooms_home_bootstrap` | **PASS** | ~181 ms, ~251 B JSON |
| `rpc_v1_room_bootstrap` | **Skipped** | No room id in home payload (empty your/popular for this fixture user) |
| `rpc_v1_activity_bootstrap` | **PASS** | ~91 ms, ~619 B JSON |

Scripts: `npm run verify:c2-staging-rpc`, `npm run verify:c2-staging-auth` (anon denied `42501`, peer notifications 0, bogus-room `room_messages` 0, secondary messaging bootstrap OK). No service role used.

---

## 4. Security verification (C2-008)

**Authorization matrix:** `117-batch-3-c2-008-security-acceptance.md` (roles × surfaces; evidence class per cell).

**Web client (Batch 3):**

- `roomMessagesPageRepository` — active membership before message SELECT (**automated-test verified**).
- `RoomMessagesAccessError` — no silent fallback to unscoped legacy fetch (**source verified**).
- Logout — trade-rooms, activity, room community caches cleared (**source + contract test**).
- LiveKit BFF — `getRouteUserAuth` on token/OBS routes (**source verified**); OBS not stored in `localStorage` (**automated**).

**Staging (authenticated JWT, no RLS bypass):** see §3 auth probes.

**Not verified (acceptance gap):** browser runtime with flags ON; private-room bootstrap deny with real room id; moderation/join-request matrix on staging; LiveKit/OBS live paths.

**Backend policy defects (pre-existing, separate from Batch 3):** e.g. `rpc_v1_room_bootstrap_message_row` keyed on `profile_is_visible_to_viewer` without explicit room-membership predicate; issues tracked in `prelaunchAdversarial.contract.test.ts` — **not modified** (PO approval).

BFF broadcast/OBS routes and RLS **unchanged** in this worktree.

---

## 5. Performance (staging RPC smoke, not browser)

| Path | Requests | Observed |
|------|----------|----------|
| Trade Rooms home RPC | 1 | ~125 ms, ~251 B |
| Activity bootstrap RPC | 1 | ~82 ms, ~619 B |
| Member sidebar (rooms ON) | 1 RPC vs 2–3 REST legacy | **Source design**; browser not measured |
| Room messages (wired repo) | 2 queries/page (pinned+main) | Same as prior PostgREST; avoids bootstrap replay for pagination |

---

## 6. Baseline test failure analysis

| Suite | Cause | Classification |
|-------|-------|----------------|
| `lib/phaseH1.routeOwnership.test.ts` | Expects `/displayedTrades/` in trades page source; baseline uses pipeline without that string | **Pre-existing outdated assertion** |
| `lib/phaseH2/H3.requestOwnership.test.ts` | Same class of source-ownership drift | **Pre-existing** |
| Several `test:livekit-phase0` files | `ERR_MODULE_NOT_FOUND` for `@/` when run via raw `node --test` without Next resolver | **Environment / runner** (not Batch 3 regression) |
| `tradeRoomBroadcastInteractive` etc. | Import graph pulls packages without path alias | **Environment** |

Batch 3 regressions: **none identified** after `npx tsc --noEmit` + `npm run build`.

---

## 7. Full verification results

| Command | Result | Evidence class |
|---------|--------|----------------|
| `npm run test:batch3-c2` (35) | **PASS** | Automated — source |
| `npm run test:batch3-c2-security` (12) | **PASS** | Automated — source |
| Room bootstrap Phase F | **PASS** | Automated — source |
| `npm run verify:c2-001` | **PASS** | Automated — source |
| `npm run verify:c2-staging-rpc` | **PASS** (room bootstrap skipped) | Authenticated staging |
| `npm run verify:c2-staging-auth` | **PASS** (4 probes) | Authenticated staging |
| `npm run test:wp000d-isolation` | **PASS** | Automated — source |
| `npx tsc --noEmit` | **PASS** | Automated |
| `PORT=3001 npm run build` | **PASS** | Automated (staging env) |
| Browser E2E (rooms/activity ON) | **Not run** | — |

**Feature flags (defaults unchanged):** `backendV2.rooms` → `NEXT_PUBLIC_BACKEND_V2_ROOMS` default **OFF**; `backendV2.activity` → `NEXT_PUBLIC_BACKEND_V2_ACTIVITY` default **OFF**; `backendV2.messages` default ON but **not** rewired in Batch 3.

---

## 8. C2-003 messaging — S2-001 handoff

**Blocked on Batch 2 / S2-001.** Baseline already has `messagingBootstrapRepository.ts` but not latest social inbox wiring.

| Capability | Baseline | Needs S2-001 |
|------------|----------|--------------|
| Inbox RPC hydration | Repository only | Messages page cutover |
| Thread bootstrap | `conversationThreadBootstrapRepository` | UI + realtime reconcile |
| Story reply refs | Display types exist | Inbox + notification navigation |
| Optimistic send | `roomMessageReconciliation` (rooms) | DM/group reconciliation owner |

**Action:** Merge S2-001 first; then wire messages route without duplicating inbox store.

---

## 9. RPCs reused

`rpc_v1_room_bootstrap`, `rpc_v1_trade_rooms_home_bootstrap`, `rpc_v1_activity_bootstrap` (+ legacy fallbacks documented in repositories).

---

## 10. Proposed local checkpoint (not committed)

Branch: `batch3/c2-communication-rooms` — all changes vs `c368caba`.

**New modules:** `lib/backendV2/tradeRoomsHome*`, `roomMessagesPageRepository.ts`, `roomSectionMessageQuery.ts`, `roomLiveChannelHub.ts`, `roomCommunityCacheInvalidation.ts`, `activityBootstrap*.ts`, tests, `supabase/staging/scripts/c2-*.mjs`, docs `115`, `116`.

**Modified consumers:** `app/community/page.tsx`, `app/notifications/page.tsx`, `lib/communityRoomLiveChannel.ts`, `lib/UserProfileProvider.tsx`, `PopularTradeRoomsPanel.tsx`, `roomBootstrapRepository.ts`, `versioning.ts`, `package.json`.

**Excluded from commit:** `.env.local`, `supabase/staging/.env.local`, `fixtures/.credentials.local.json`, `node_modules`, `.next`.

---

## 11. Remaining blockers

1. wp000e fixture room membership for room-bootstrap + moderation authorization runtime proofs (fixture proposal in `117` §6).
2. Browser verification with `NEXT_PUBLIC_BACKEND_V2_ROOMS=1` and `NEXT_PUBLIC_BACKEND_V2_ACTIVITY=1` on port 3001.
3. **Batch 2 dependencies:** S2-001 (messaging inbox/thread UI, C2-003); S2-005 (shared `invalidateBackendV2SocialCaches` ordering with room logout clears); S2-003 (story-reply notification navigation); S2-004 optional (explore room seeds for discovery proofs).
4. Batch 2 conflict resolution on `community/page.tsx` / `UserProfileProvider.tsx`.

---

## 12. C2 package status (Batch 3 independent)

| Package | Status |
|---------|--------|
| C2-001 Rooms bootstrap / home / messages / live / mutations | **Done** (wired + tests) |
| C2-002 Voice/broadcast | **Mock/source tests only**; BFF unchanged |
| C2-003 Messaging | **Handoff** (blocked S2-001) |
| C2-004 Activity | **Done** (`notifications` RPC path) |
| C2-005 Realtime/session | **Partial** (room hub + logout; messaging owner post-S2-001) |
| C2-006–007 | Covered by phase tests + staging scripts |
| C2-008 Security acceptance | **Done** (matrix + probes; **not** full runtime acceptance) |

**Recommended integration sequence:** Batch 2 baseline commit → merge this branch → resolve shared session/community files → staging flags ON → fixtures → C2-003 after S2-001 → external LiveKit checklist (`117` §7).

**Proposed checkpoint message (not committed):**

```
batch3(c2): trade rooms home, room messages, activity bootstrap wiring + C2-008 security acceptance
```