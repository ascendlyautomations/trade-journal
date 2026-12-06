# Batch 3 C2 — Integration readiness (post C2-008 focus)

**Baseline implementation:** docs `115`, `116` — **do not re-wire** home bootstrap, message pagination, live hub, activity bootstrap, or logout clears.

---

## 1. Authorization → legacy fallback (verified)

| Path | Auth / deny behavior | Legacy fallback |
|------|----------------------|-----------------|
| `loadRoomBootstrapForUser` | Denials **throw** | Only `isRoomBootstrapRpcUnavailable` |
| `loadActivityBootstrapForUser` | `isBackendV2AuthorizationError` **rethrow** | Only missing RPC (`isActivityRpcUnavailable`) → **200-cap** legacy SELECT |
| `fetchMemberRoomsForCommunity` | Auth **rethrow** (2025-12-04 tighten) | Non-auth errors → legacy sidebar (RLS-scoped) |
| `fetchPopularTradeRoomsViaHomeBootstrap` | Auth **rethrow** | Other errors → legacy popular |
| `loadRoomMessagesFirstPage` | `RoomMessagesAccessError` — **no** legacy | UI shows access error |
| `/notifications` flag ON | Bootstrap failure → **error state** | **No** inline `.limit(200)` in same branch |

Automated: `npm run test:batch3-c2` includes `batch3-c2-fallback-safety.test.ts`.

---

## 2. Activity 200-row legacy limit

| `backendV2.activity` | Initial load | Realtime in-memory cap |
|----------------------|--------------|-------------------------|
| **OFF** | `notifications` `.limit(200)` on page | `slice(0, 200)` |
| **ON** | `loadInboxNotificationsForUser` — up to **25 × 40** RPC pages | `slice(0, 2000)` on INSERT |
| **ON**, RPC missing only | Repository legacy path — **200** per `ACTIVITY_LEGACY_WEB_CAP` | Same 2000 cap once flag ON |

**Integration note:** Users with **>200** notifications still see truncation until flag ON **and** RPC healthy. Batch 2 badge authority unchanged.

---

## 3. Membership revocation

| Event | Client behavior | Evidence |
|-------|-----------------|----------|
| Leave / kick (join handlers) | `invalidateRoomCommunityOnMembershipChange` — home cache, room bootstrap, **live channel** for room | Source + wired |
| Message fetch after revoke | `assertActiveRoomMember` → `RoomMessagesAccessError` | Automated |
| Room bootstrap after revoke | RPC `room_access_denied` or legacy deny | **Blocked:** no fixture room id on wp000e primary |
| Sidebar list | Home bootstrap refresh after join; leave should refresh (existing handlers) | Browser not verified |

---

## 4. Cross-user isolation

| Layer | Mechanism | Verified |
|-------|-----------|----------|
| Trade rooms home cache | Key prefix `userId\|…` | Automated |
| Activity cache | `userId` in key | Source |
| Live hub | `viewerId\|roomId`; `clearCommunityRoomLiveChannelsForViewer` on logout / membership | Source + registry tests |
| Notifications RLS | Primary cannot count secondary rows | Staging |
| Stale realtime | Hub teardown + logout clears | Source; **browser not verified** |

**Risk (documented):** `subscribeCommunityRoomLiveChannel` falls back to `"anonymous"` if `viewerId` omitted — community page passes `viewerId: user?.id` (integration test).

---

## 5. Staging authorization probes (`verify:c2-staging-auth`)

| Probe | Result |
|-------|--------|
| Anon `rpc_v1_room_bootstrap` | `42501` |
| Anon `rpc_v1_activity_bootstrap` | `42501` |
| Anon home bootstrap | **Allowed** — `your_rooms: []`, `viewer_id: null` (public discovery RPC contract) |
| Cross-user notifications SELECT | Count 0 |
| Non-member `room_messages` | 0 rows |
| Secondary messaging bootstrap | OK |

---

## 6. Browser verification checklist (manual / optional)

**Prereq:** worktree `PORT=3001`, staging `.env.local`, test account from wp000e credentials (gitignored).

| Step | Flags | Expect |
|------|-------|--------|
| Notifications load | `localStorage backendV2.activity = "1"` | Network: `rpc_v1_activity_bootstrap` (not bare 200-row REST only) |
| Notifications load | flag OFF | Single REST with limit 200 |
| Trade Rooms sidebar | `backendV2.rooms = "1"` | Home RPC; no duplicate sidebar REST on happy path |
| Logout → login other user | both ON | No prior user rooms/notifications in UI (session cache) |
| Open room → logout | rooms ON | Realtime quiet (no inserts after teardown) |

**Blocked without fixtures:** private room access deny UI, moderation, join-request flows, pagination >1 page messages.

---

## 7. Batch 2 blockers (unchanged)

- **S2-001:** messaging inbox / thread — C2-003
- **S2-005:** align logout with `invalidateBackendV2SocialCaches`
- **S2-003:** story-reply notification navigation
- Fixture room membership for `rpc_v1_room_bootstrap` staging smoke

---

## 8. Backend policy notes (not fixed in Batch 3)

- `rpc_v1_trade_rooms_home_bootstrap` granted to **anon** (discovery-only; member list empty when `auth.uid()` null).
- `prelaunchAdversarial.contract.test.ts` findings remain PO-owned.

---

## 9. Verification commands (current)

```bash
npm run test:batch3-c2          # 35 tests incl. fallback safety
npm run test:batch3-c2-security # 12 tests
npm run verify:c2-staging-auth
npm run verify:c2-staging-rpc   # room bootstrap still skipped
npx tsc --noEmit
PORT=3001 npm run build
```

No commit/merge until PO approves checkpoint.