# C2-009 — Final Independent Batch 3 Closure

**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-batch3-c2`  
**Baseline:** `c368caba099a243dcc77091381dcdcce1c669147` (HEAD unchanged; all work uncommitted)

---

## 1. Additional defects corrected

| Defect | Fix |
|--------|-----|
| `test:livekit-phase0` path-alias failures under raw `node --test` | `package.json` — runner switched to `tsx --test` (153/153 pass) |
| Activity UI showed legacy “up to 200” copy when `backendV2.activity` ON | `getActivityV2FilterHistoryNote()` in `activityV2Presentation.ts` + `ActivityV2Filters.tsx` |
| Staging probe for message-row leak | `verify:c2-room-message-row` script (read-only; skipped without anchor message) |

No RLS, BFF, or native changes.

---

## 2. Browser runtime verification (localhost:3001, staging `.env.local`)

**Session:** wp000e `primary_pro` (fixture account). Flags via `localStorage`: `backendV2.rooms=1`, `backendV2.activity=1`.

| Scenario | Result |
|----------|--------|
| Trade Rooms `/community` | **Empty join list** — “Select a room” (no wp000e room membership) |
| Home bootstrap RPC | **1×** `rpc_v1_trade_rooms_home_bootstrap` (~142 ms perf entry; transferSize opaque in browser) |
| Activity `/notifications` load | **1×** `rpc_v1_activity_bootstrap`; 1 follow notification visible |
| Activity tab filters | **Trade Rooms** tab → empty state (no room notifications in fixture data) |
| Category filters (Likes/Comments/Followers) | **Partial** — only follower data present |
| Pagination | **Not verified** — insufficient notification volume |
| Navigation community ↔ notifications | **OK** |
| Route revisit cache | **Not quantified** in this pass (session cache expected) |
| Logout / account switch | **Not completed** in browser pass |
| Flags OFF vs ON | **ON verified**; OFF not re-run in browser |
| Joined-room / moderation / revoke UI | **Not claimed** (no room fixtures) |

**Observed duplicate requests (community reload):** multiple `conversation_member_preferences` + `get_conversation_unread_counts` (sidebar badge paths — **not introduced by Batch 3**; track in combined integration).

---

## 3. Communication test runner resolution

| Suite | Runner | Result |
|-------|--------|--------|
| `test:livekit-phase0` | **`tsx --test`** | **153/153 PASS** (was failing: `@/` resolve under `node --experimental-strip-types`) |
| `test:batch3-c2` | `node --experimental-strip-types` | **35/35 PASS** |
| `test:batch3-c2-security` | same | **12/12 PASS** |

Genuine behavioral failures: **none** once runner fixed. Journal `phaseH*` suites remain out of scope.

---

## 4. Room authorization — `rpc_v1_room_bootstrap_message_row`

### Definition (latest: `20261109143000_trade_room_voice_message_projection.sql`)

- **Language:** SQL, **STABLE**, **`SECURITY DEFINER`**, `search_path = public`
- **Grants:** `REVOKE ALL FROM PUBLIC`; **`GRANT EXECUTE TO authenticated`** (not anon)
- **Predicate:** `where m.id = p_message_id and public.profile_is_visible_to_viewer(m.user_id)`
- **Missing:** `is_active_room_member(auth.uid(), m.room_id)` / `can_read_trade_room_messages(m.room_id)`

### Impact

Any **authenticated** caller who knows a `room_messages.id` can invoke the RPC directly. **SECURITY DEFINER bypasses `room_messages` RLS.** If the author profile is visible, **message body/content from private rooms** may leak without membership.

`rpc_v1_room_bootstrap` only calls this helper **after** room access checks; **direct RPC invoke** is the risk (`prelaunchAdversarial.contract.test.ts` asserts membership/read helpers).

### Staging

`npm run verify:c2-room-message-row`: **skipped** leak scenario (primary has **no** RLS-visible `room_messages`); bogus id returns null.

### Remediation proposal (DB — PO approval)

```sql
-- Narrow addition to WHERE clause:
and (
  public.is_active_room_member(auth.uid(), m.room_id)
  or public.can_read_trade_room_messages(m.room_id)
)
```

**Regression:** extend migration contract / prelaunch adversarial test (already expects those helpers).  
**Native:** iOS uses room bootstrap envelope, not ad-hoc message-row RPC — **compatible** if predicate added.  
**Rollback:** restore prior function body from `20261109143000_*` migration file.

**Classification:** **Production release blocker** until migrated and leak probe passes with fixture anchor.

---

## 5. Remaining native parity gaps (not independently closed)

| Area | Gap | Blocker |
|------|-----|---------|
| Room/channel unread | Web uses `fetchUnreadByRoomIds` + hub | Fixtures for multi-channel |
| Membership revoke UI | Invalidation wired; UX not browser-proven | Fixtures |
| Moderator transitions | Existing moderation RPCs; not RTV | Fixtures + browser |
| Room/channel deletion | No Batch 3 change | Phase 3 / product |
| Message send retry | Room reconciliation exists; DM post–S2-001 | Batch 2 |
| Attachments / signed URLs | Existing media paths | Phase 3 RTV |
| Join-request / invite navigation | Activity modal exists | Fixture + S2-003 links |
| Activity destinations | Story replies | S2-003 |
| Live voice/broadcast cleanup on logout | Room hub cleared; LiveKit store not in `UserProfileProvider` | Phase 3 / live RTV |
| Voice/broadcast external | Mock tests only | External runtime |

---

## 6. Executable fixture proposal (`supabase/staging/fixtures/c2-communication-plan.json`)

Deterministic **plan only** — `npm run verify:c2-fixture-plan` validates shape; **no seed without PO**.

See `supabase/staging/fixtures/c2-communication-plan.json` and `scripts/c2-fixture-plan-verify.mjs`.

Anchors: **wp000e:v1** identities unchanged; financial journal anchors untouched.

Covers: public/private rooms, roles, pending/removed/banned, 2+ channels, 50+ messages, join requests, activity read/unread + story_id, DM + group conversation ids for post–S2-001 RTV.

---

## 7. Messaging integration requirements (Batch 2 — read-only)

From S2-001 report + baseline contracts:

| Item | Requirement on merge |
|------|---------------------|
| Thread bootstrap | Enable `backendV2.messageThreads` after inbox; `loadConversationThreadBootstrap` — single owner |
| Optimistic reconciliation | Reuse Batch 2 `messagingBootstrapRepository` patches; no second inbox store |
| Realtime | One DM realtime owner; coordinate with room hub refcount |
| Read/unread | `rpc_v2_messaging_bootstrap` mark-read flag; badge via existing `useSocialNotificationUnreadCount` |
| Story replies | S2-003 `loadDmReferencedStory` + notification `story_id` routes |
| Deep links | Preserve `/story/[id]` + inbox navigation from Batch 2 |
| Logout | Order: `clearRoomCommunityCachesOnLogout` + `invalidateBackendV2SocialCaches` + messaging bootstrap clear |

**Do not implement in Batch 3 worktree.**

---

## 8. Test and build results (exact)

| Command | Result |
|---------|--------|
| `npm run test:batch3-c2` | **35 pass** |
| `npm run test:batch3-c2-security` | **12 pass** |
| `npm run test:livekit-phase0` | **153 pass** |
| `npm run verify:c2-001` | pass |
| `npm run verify:c2-staging-auth` | **6 pass** |
| `npm run verify:c2-staging-rpc` | pass (room bootstrap skipped) |
| `npm run verify:c2-room-message-row` | pass (leak skipped) |
| `npm run test:wp000d-isolation` | pass |
| `npx tsc --noEmit` | pass |
| `PORT=3001 npm run build` | pass |

---

## 9. Batch 2 dependencies (exact)

- **S2-001** — C2-003 messaging cutover  
- **S2-003** — story-reply notification navigation  
- **S2-005** — unified social cache invalidation vs room logout  
- **S2-004** — optional explore room seeds  
- Merge conflicts: `community/page.tsx`, `UserProfileProvider.tsx`, `notifications/page.tsx`, `versioning.ts`

---

## 10. Production release blockers

1. **`rpc_v1_room_bootstrap_message_row`** — confirmed IDOR-class exposure via code inspection; staging leak test **inconclusive** without fixtures.  
2. Prelaunch adversarial findings (PO-owned) not cleared.  
3. No full browser proof for revoke, moderation, pagination, logout isolation.  
4. LiveKit/OBS not activated or RTV.

---

## 11. Local checkpoint readiness

**Ready** to commit in Batch 3 worktree when PO approves:

```
batch3(c2): rooms/activity wiring, C2-008 security, C2-009 closure (tsx livekit, activity copy, probes)
```

**Exclude:** `.env.local`, `fixtures/.credentials.local.json`, `node_modules`, `.next`.

**Batch 3 independent closure:** **complete** for actionable web/backend-prep work.  
**Integration with Batch 2:** **proceed** for room/activity slice after S2 baseline + conflict resolution.  
**Production:** **blocked** on message-row RPC remediation (and full RTV).