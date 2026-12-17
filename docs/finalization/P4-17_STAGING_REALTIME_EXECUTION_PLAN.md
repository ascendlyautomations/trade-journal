# P4-17 Staging Realtime Execution Plan (EXEC-03 — proposal only)

**Status:** EXEC-03 **blocked** on automated paths (2026-12-16) — requires Dashboard SQL Editor. EXEC-04 helpers re-applied via `psql`. See [`PHASE_2C_REPORT.md`](PHASE_2C_REPORT.md).  
**Staging ref:** `vasclfbyzwlhngbiwiaq` (verified in Phase 2 read-only inventory).  
**Production:** Out of scope.

---

## 1. Current state (documented / static)

| Item | Staging (Phase 2 read-only) | Repo intent |
|------|------------------------------|-------------|
| `realtime_dm_conversation_id_from_topic` | Present | `20261217120002` (EXEC-01 committed locally) |
| `realtime_typing_room_id_from_topic` | Present | same |
| `realtime.messages` RLS policies | **0** | Manual + optional migration tail in `17120000` |
| P4-17 helpers in `schema_migrations` | Ledger name `p4_17_realtime_topic_helpers` | Forward `17120002` for prod |

**Hosted verification queries (read-only, run at EXEC-03 approval):**

```sql
select relrowsecurity from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'realtime' and c.relname = 'messages';

select policyname, cmd from pg_policies
  where schemaname = 'realtime' and tablename = 'messages';
```

---

## 2. Client channel map (web)

| Surface | Topic pattern | Events | Config | Auth gate |
|---------|---------------|--------|--------|-----------|
| DM thread | `messages-{conversationUuid}` | `broadcast` typing; `postgres_changes` on `messages` | `typingRealtimeChannelConfig()` → `private: true` when `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME=1` | Page access + participant RPCs for data plane |
| Trade room | `typing-room-{roomUuid}` | `broadcast` typing | same | Active member; room join state |
| Message delivery | Postgres CDC | `messages` filtered by `conversation_id` / room | Not `realtime.messages` RLS | RLS on `public.messages` + RPC row reads |

**Files:** `app/(app)/messages/[id]/page.tsx`, `app/community/page.tsx`, `lib/messaging/privateTypingChannelConfig.ts`, `lib/messaging/privateMediaFlags.ts`.

**Not in P4-17 scope:** LiveKit broadcast/livestream, feed presence, `roomPresence` flag (separate BFF/channels).

---

## 3. Intended authorization model (typing broadcast)

Policies in `supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql`:

- **Extension** must be `broadcast`.
- **DM:** topic `messages-%` + `is_conversation_participant_secure(parsed_uuid, auth.uid())`.
- **Room:** topic `typing-room-%` + `is_active_room_member(parsed_uuid, auth.uid())`.
- **Authenticated only** for insert/select on `realtime.messages`.

**Does not govern:** Postgres replication subscriptions, public anon channels, or LiveKit.

---

## 4. Staging SQL + configuration (ordered)

| Step | Action | Rollback |
|------|--------|----------|
| 1 | Confirm helpers exist (skip if already applied; `CREATE OR REPLACE` safe) | N/A |
| 2 | Run `P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql` in SQL Editor as owner | Drop both policies; optionally `ALTER TABLE realtime.messages DISABLE ROW LEVEL SECURITY` **only** if emergency (re-opens typing — document) |
| 3 | Dashboard → **Realtime** → disable **public** access for private channels (per manual header) | Re-enable public access (weakens model) |
| 4 | Staging web: set `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME=1` (Vercel staging only) | Env `0` |
| 5 | iOS TestFlight staging build with equivalent typing flag | Turn flag off |

**Do not** run step 2 until EXEC-03 explicitly approved.

---

## 5. Validation matrix (runtime — staging)

| Actor | DM `messages-{id}` subscribe/send typing | Room `typing-room-{id}` | Postgres message CDC |
|-------|------------------------------------------|---------------------------|-------------------------|
| Active participant / member | **Allow** | **Allow** | Allow (existing) |
| Authenticated non-member | **Deny** | **Deny** | Deny (existing RPC/RLS) |
| Removed / banned member | **Deny** | **Deny** | Deny |
| Unauthenticated | **Deny** | **Deny** | Deny |
| Wrong UUID in topic | **Deny** (parser → null) | **Deny** | N/A |

**Regression checks:** Two test users — A in convo, B not; verify B cannot receive A typing on DM and room topics after policies + private channels.

---

## 6. Risk notes

- **Breaking typing** if policies applied before helpers → run helpers first (staging already has helpers).
- **Breaking typing** if private Realtime flag ON but policies missing → keep flag OFF until step 2 completes.
- **`messages-{id}` topic** also used when typing flag OFF with public channel config — policies still apply once enabled; test both flag states.
- **Broadcast/livestream** uses different stacks — not gated by these policies.