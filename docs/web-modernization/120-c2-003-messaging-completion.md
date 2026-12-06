# C2-003 / C2-005 — Messaging integration completion (web-modernization tree)

**Worktree:** `/Users/TradeTraxs/Developer/trade-journal`  
**Not integrated:** separate Batch 3 worktree (room/activity logout deltas documented below)

---

## 1. Implementation changes (this pass)

| Area | Change |
|------|--------|
| **Unread duplicate RPC** | `messages` or `messageThreads` ON → `tj-unread-messages-refresh` no longer calls `get_conversation_unread_counts` (`useAppNavBadges`, `Navbar`, mobile/iOS nav) |
| **Inbox realtime** | `patchMessagingInboxAfterIncomingMessage` — bootstrap cache + `MESSAGING_DM_UNREAD_LOCAL_PATCH` (`MessagesShell`) |
| **Mark-read** | `markConversationMessagesSeen` patches inbox/session locally when bootstrap flags ON (no navbar GUC fan-out) |
| **Pin prefs SELECT** | V2 inbox skips redundant `fetchPinnedConversationIds` when RPC `is_pinned` trusted (`syncPersonalInboxPins`) |
| **Thread RPC auth** | `isBackendV2AuthorizationError` rethrow before legacy fallback (`conversationThreadBootstrapRepository`) |
| **Activity copy** | (Batch 3 tree only — not in this worktree) |
| **Local staging** | `.env.local`: `NEXT_PUBLIC_BACKEND_V2_MESSAGE_THREADS=1` (with existing `MESSAGES=1`) |

**Preserved:** `MessagesShell` bootstrap path, `messagingBootstrapRepository`, `DmReferencedStoryViewer`, S2 cache invalidation, optimistic merge helpers.

---

## 2. Conversation thread bootstrap readiness

| Item | Status |
|------|--------|
| `rpc_v1_conversation_thread_bootstrap` wired | **Yes** — `initThreadV2` when `messageThreads` ON |
| Pagination | **Yes** — `loadOlderMessages` cursor via repository |
| Cache reuse | **Yes** — `readConversationThreadCache` + session snapshot |
| Legacy when flag OFF | **Yes** — REST chain unchanged |
| Auth → legacy | **Blocked** — authorization errors throw |
| Staging | `staging:s2-001-verify` thread own/foreign probes (existing script) |

Enable locally: `NEXT_PUBLIC_BACKEND_V2_MESSAGE_THREADS=1` (set in `.env.local` for RTV).

---

## 3. Sending and reconciliation

Existing: `mergeRealtimeMessageIntoList`, optimistic send paths in `[id]/page.tsx`, `roomMessageReconciliation` pattern for rooms only.

**No second store added.** Thread V2 apply uses `mergeMessageLists` for pagination/realtime.

**Further RTV:** multi-send stress, out-of-order responses — browser with wp000e DMs (2 conversations in bootstrap).

---

## 4. Inbox consistency

| Mechanism | Role |
|-----------|------|
| `rpc_v2_messaging_bootstrap` | Summaries, unread, ordering |
| Inbox realtime | Local row patch + incoming bootstrap patch |
| `tj-messaging-inbox-conversation-unread-patch` | Shell listens for thread read |
| `MESSAGING_DM_UNREAD_LOCAL_PATCH` | Nav badges |

No full history refetch for summary updates.

---

## 5. Realtime ownership and duplicate-request resolution

| Owner | Scope |
|-------|--------|
| **Inbox summaries** | `messagingBootstrapCache` + `MessagesShell` state |
| **Thread messages** | Thread page state + `conversationThreadBootstrapCache` |
| **Global DM badge** | `sessionBootstrapCache` / local patch events |
| **Per-conversation unread** | Bootstrap payload; patched locally |
| **Inbox realtime** | Single `inbox-messages-{userId}` channel |
| **Thread realtime** | Single `messages-{conversationId}` channel |

**Resolved:** redundant `get_conversation_unread_counts` on inbox realtime/mark-read when `messages` ON (same class as Batch 3 browser observation).

**Open:** `conversation_member_preferences` not watched on web (iOS `dm-read`); cross-device read cursor needs refetch or future subscription.

---

## 6–8. Story replies, attachments, authorization

| Area | Status |
|------|--------|
| Story replies | **Wired** — `storyReplyMessage`, `DmReferencedStoryViewer`, thread UI |
| Attachments | **Existing** contracts; no new upload paths |
| Auth | Thread RPC + messaging bootstrap migrations; staging S2-001 probes; **no RLS changes** |

**Backend:** `rpc_v1_room_bootstrap_message_row` remains a **production blocker** (Batch 3 C2-009 investigation) — separate from DM thread RPC.

---

## 9. Native functional parity (web)

| Capability | Web |
|------------|-----|
| Inbox V2 bootstrap | ON (default) |
| Thread V2 bootstrap | ON locally via env; **default OFF** in `flags.ts` |
| Local unread patch | Parity with iOS `InboxMarkReadCoordinator` direction |
| Prefs realtime | **Gap** — web inbox refetch on focus |

---

## 10. Browser / performance (partial)

**Recommended RTV (PORT=3000, `MESSAGES=1`, `MESSAGE_THREADS=1`):**

- Inbox cold: expect `rpc_v2_messaging_bootstrap` (not 200-row REST).
- Open DM: `rpc_v1_conversation_thread_bootstrap` once; no parallel `loadMessages` when V2 succeeds.
- Realtime INSERT (other tab): inbox patch without `get_conversation_unread_counts`.
- Nav badge: `MESSAGING_DM_UNREAD_LOCAL_PATCH` only.

**Not measured in this pass:** full HAR counts (dev server not required for acceptance of code changes).

---

## 11. Test and build results

| Suite | Result |
|-------|--------|
| `conversationThreadBootstrap.cleanup.test.ts` | **15/15** |
| `conversationThreadBootstrap.phaseG.test.ts` | run with cleanup (pass in combined run) |
| `messagingBootstrap.phase6.test.ts` | pass in combined run |
| `staging:s2-001-verify` | **ok** |
| `npx tsc --noEmit` | **pass** |
| `npm run build` | **pass** |

---

## 12. Fixture requirements

- wp000e: 2 DM conversations (existing); need **50+ messages** per thread for pagination RTV.
- Group conversation with 3+ participants for group-specific parity.
- Story-reply message row for viewer tap RTV.

---

## 13. Batch 3 reconciliation (future merge)

When merging Batch 3 worktree:

| File | Reconcile |
|------|-----------|
| `UserProfileProvider.tsx` | Order: `clearMessagingBootstrapCache` + `clearConversationThreadCache` + Batch 3 `clearRoomCommunityCachesOnLogout` + S2 `invalidateBackendV2SocialCaches` |
| `community/page.tsx` | Independent room wiring vs messaging sidebar prefs |
| Activity / room realtime | Keep separate hubs; messaging inbox channel unchanged |

---

## 14. Remaining blockers

| Blocker | Class |
|---------|--------|
| Production default `messageThreads` OFF | PO flag rollout |
| Full browser pagination/send matrix | Fixtures + RTV |
| `conversation_member_preferences` realtime | Phase 3 / parity |
| `rpc_v1_room_bootstrap_message_row` | DB PO (production blocker) |
| Batch 3 branch merge | Integration checkpoint |