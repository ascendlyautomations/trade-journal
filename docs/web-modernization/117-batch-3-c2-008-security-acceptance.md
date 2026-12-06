# C2-008 — Communication Security Acceptance

**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-batch3-c2`  
**Baseline:** `c368caba099a243dcc77091381dcdcce1c669147`  
**Staging:** `vasclfbyzwlhngbiwiaq` (anon JWT only)

---

## 1. Authorization matrix (evidence class)

| Actor | DM / group messages | Room messages | Room bootstrap RPC | Activity RPC | Voice/Broadcast BFF |
|-------|---------------------|---------------|-------------------|--------------|---------------------|
| **Unauthenticated** | RPC `not_authenticated` (source) | RLS denies SELECT (source) | **Staging:** RPC `42501` | Guest read-only empty payload (source) | `getRouteUserAuth` 401 (source) |
| **Non-member** | Not in `conversation_participants` (source) | `room_access_denied` / empty RLS (source + **staging** bogus room 0 rows) | `room_access_denied` unless `can_read_trade_room_messages` (source) | N/A | N/A |
| **Pending join** | Participant rules only (source) | Member gate / join policy (source) | Not active member → denied unless public read (source) | Own notifications only (RLS) | N/A |
| **Member** | `rpc_v2_messaging_bootstrap` membership CTE (source) | RLS + repository `assertActiveRoomMember` (**wired**) | Allowed (source) | Invoker + RLS (source) | Session + room auth (BFF source) |
| **Moderator** | Same as member + moderation RPCs (source) | Moderation policies (source) | Same as member | Same | Moderate routes auth (source) |
| **Owner** | Same as member | Owner moderation (source) | `is_owner` in bootstrap (source) | Same | Broadcast owner routes (source) |
| **Removed (`left_at`)** | Participant removal (source) | Not active member (source) | Denied (source) | Own activity only | N/A |
| **Banned** | Block lists in messaging RPC (source) | Insert policy `is_banned` (source) | Denied via membership/read helpers (source) | N/A | N/A |

**Evidence legend:** source = migration/source contract test; **staging** = `verify:c2-staging-auth` / `verify:c2-staging-rpc`; browser = not run.

---

## 2. Backend enforcement verified (Batch 3)

| Surface | Enforcement | Evidence |
|---------|-------------|----------|
| `rpc_v1_room_bootstrap` | `auth.uid`, member or `can_read_trade_room_messages` | `batch3-c2-security.contract.test.ts` |
| `rpc_v2_messaging_bootstrap` | `auth.uid`, `conversation_participants` | contract test |
| `rpc_v1_activity_bootstrap` | `security invoker` + notifications RLS | contract test; staging peer count 0 |
| `rpc_v1_conversation_thread_bootstrap` | participant gate | contract test |
| `room_messages` REST | RLS | staging non-member 0 rows |
| Room page repository | `room_members.left_at` | wired + contract test |
| LiveKit OBS/token | `getRouteUserAuth` | contract test |

---

## 3. Sensitive data

| Asset | Handling | Batch 3 check |
|-------|----------|---------------|
| OBS / stream credentials | BFF only, authenticated | Routes unchanged; no `localStorage` persistence (test) |
| Voice tokens | BFF `app/api/livekit/token` | Session gate (test) |
| Notification payloads | RLS-scoped | Staging cross-user count 0 |
| Room/DM content caches | User-scoped keys; logout clear | `UserProfileProvider` (wired + test) |
| Previous-user bleed | Logout clears room/activity/home caches | wired |

**Backend policy defects (pre-existing, not Batch 3):** tracked by `prelaunchAdversarial.contract.test.ts` (e.g. `rpc_v1_room_bootstrap_message_row` visibility predicate scope, `ensureProfileForUser` `is_pro: true` insert). **Not fixed** — PO/backend approval required.

---

## 4. Session isolation

| Check | Status |
|-------|--------|
| Logout clears room bootstrap / home / activity / room live hub | **Implemented** (`UserProfileProvider`) |
| Account switch | Same cache keys include `userId` — **source** |
| Stale realtime after logout | Hub teardown on `clearRoomCommunityCachesOnLogout` — **source**; browser not verified |
| Batch 2 session owner | **Handoff:** merge may need ordering with social realtime hub |

---

## 5. Feature flag & fallback safety

| Flag | OFF behavior | ON behavior | Fallback |
|------|--------------|-------------|----------|
| `backendV2.rooms` | Legacy member sidebar; legacy popular rooms; inline messages unchanged for bootstrap path | Home RPC + message repository | Home RPC failure → legacy sidebar only (not wider auth) |
| `backendV2.activity` | 200-row notifications SELECT | `loadInboxNotificationsForUser` paginated RPC | RPC **missing only** → 200-cap legacy; **auth errors throw**; page does not fall back to REST when flag ON |
| `backendV2.messages` | Unchanged inbox (Batch 2/S2-001) | Not wired in Batch 3 | — |

**Verified:** `community/page.tsx` does not call `fetchMemberRoomsForSidebar` when wired path active. Access errors do not widen to unauthenticated legacy message fetch (`RoomMessagesAccessError`).

---

## 6. Fixture proposal (non-persistent)

Extend WP-000E **anchors** only (no seed without PO):

| Fixture | Purpose |
|---------|---------|
| Primary member of **private** room | Room bootstrap + message RLS deny non-member |
| Secondary **non-member** | Unauthorized bootstrap denial |
| Room with **2+ channels** + message pages | Pagination + channel scope |
| **Moderator** + **owner** roles | Moderation RPC/UI |
| Pending **join request** | Join flow auth |
| **Banned** member row | Ban enforcement |
| DM + **group** with 50+ messages | Messaging pagination (post S2-001) |
| Notifications: read + unread + **story_id** | Activity filters |

---

## 7. External runtime checklist (authorized env only)

| Test | Env | Safety |
|------|-----|--------|
| General Voice join/leave | Staging LiveKit enabled | No production keys |
| Invite-to-talk | Staging | Moderator session |
| OBS prepare + credential rotate | Staging BFF | Owner only; revoke after test |
| Broadcast start/stop | Staging | Single room; terminate in finally |
| Viewer playback | Staging | Non-owner account |
| Push delivery | **Separate approval** | Sandbox APNs only |

---

## 8. Verification results (C2-008)

| Suite | Class |
|-------|-------|
| `test:batch3-c2-security` (12) | **Automated — source** |
| `verify:c2-staging-auth` | **Authenticated staging** |
| `verify:c2-staging-rpc` | **Authenticated staging** (partial room bootstrap) |
| `test:batch3-c2` (26) | Automated |
| Room Phase F / `verify:c2-001` / `test:wp000d-isolation` | Automated |
| `npx tsc --noEmit` / `PORT=3001 npm run build` | Automated |

**Not claimed:** full communication security acceptance — missing browser runtime, private-room bootstrap denial with real room id, moderation matrix on staging, messaging thread auth with fixtures.

---

## 9. Integration manifest pointer

See `116-batch-3-c2-integration-manifest.md` (updated with security + S2 dependencies).

---

## 10. Recommended integration sequence

1. Merge Batch 3 worktree after Batch 2 baseline commit.
2. Resolve `UserProfileProvider` + `community/page.tsx` conflicts.
3. Enable `backendV2.rooms` / `activity` on staging preview only.
4. Apply fixture expansion (PO) → rerun `verify:c2-staging-auth` with private room ids.
5. S2-001 → C2-003 messaging completion → C2-005 realtime single-owner audit.