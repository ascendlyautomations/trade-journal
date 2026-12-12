# Phase 4A Follow-up — DM Stranger Denied Root Cause & Closure

**Date:** 2026-12-12  
**Staging:** `vasclfbyzwlhngbiwiaq` only  
**No production / commits / pushes / deployments**

---

## Root cause (`dm.message_row.stranger_denied`)

**Classification:** Confirmed authorization vulnerability (not a test harness bug).

1. **`messages.channel` defaults to `'random'`** on many rows (including synthetic/service-role inserts with `conversation_id` set).
2. **`rpc_v1_conversation_thread_message_row`** (Phase 4A initial form) authorized with:
   ```sql
   (conversation participant) OR (m.channel is not null)
   ```
3. Any authenticated user could hydrate **conversation** messages whenever `channel` was non-null, **without membership** — unrelated users received full JSON (content, reactions, trade/post IDs, media URLs).

The regression harness correctly used **distinct JWTs** and disposable users; **service role was only used for fixture setup**, not for the stranger RPC (verified `anonKey !== serviceKey`). Participant table contained only A/B; stranger C was not a member.

**Why it looked like “RLS worked but RPC failed”:** Thread bootstrap correctly denied non-participants, while the message-row RPC used the loose lobby OR branch.

---

## Implementation changes

| Change | Location |
|--------|----------|
| DM RPC: lobby path only when `conversation_id IS NULL` and `channel IS NOT NULL` | `20261215130000_messaging_social_phase4a_channel_lobby_split.sql` (+ reconciled `20261215120000…`) |
| `is_conversation_participant_secure`: require `p_user_id = auth.uid()` | Same |
| RLS `messages_select_lobby_authenticated`: require `conversation_id IS NULL` | Same |
| RLS `messages_select_own`: lobby branch requires `conversation_id IS NULL` | Same |
| `users_have_active_block`: caller must be ∈ `{p_user_a, p_user_b}` (App Store RPC compatibility) | Same |
| Regression: `messaging-phase4-rpc.mjs` (full JSON body), harness checks, legacy channel case, banned room insert | `supabase/staging/scripts/…` |

**Staging migrations applied:** `messaging_social_phase4a_channel_lobby_split`, `messaging_social_phase4a_messages_select_own_lobby`.

**Migration reconciliation:** New canonical follow-up `20261215130000_…` captures staging patches; `20261215120000` updated for replay shape. Prior staging MCP patches remain in history; **replay order** is `…120000` → `…130000` for final definitions.

---

## Regression results

### Messaging Phase 4 (`npm run test:messaging-social-phase4-regression`)

**Run:** `90d737de` — **10 pass, 0 fail, 2 skip**

| Test | Result |
|------|--------|
| `dm.harness.distinct_sessions` | PASS |
| `dm.message_row.participants_allowed` | PASS |
| `dm.message_row.stranger_denied` | **PASS** |
| `dm.message_row.unauthenticated_denied` | PASS |
| `dm.message_row.legacy_channel_nonnull_denied` | PASS |
| `dm.rls.removed_participant_denied` | PASS |
| `block.oracle.third_party_pair_not_leaked` | PASS |
| `block.legacy_pair_rpc_app_store_compatible` | PASS |
| `block.peer_scoped_rpc_ok` | PASS |
| `room.banned_member_insert_denied` | PASS |
| `mark_read.bff_http` | SKIP (no staging app URL) |
| `dm.guest_showcase_session` | SKIP (dedicated guest fixture) |

### Phase 1–3 (unchanged passing)

| Suite | Result |
|-------|--------|
| `test:entitlement-phase1-regression` | 36 pass, 4 skip |
| `test:broker-phase3-regression` | 4 pass, 4 skip |
| `test:messaging-social-phase4-units` | 6 pass |
| `test:prelaunch-adversarial` | 8 pass, 3 fail (P4-02 / P4-11 only) |

---

## Compatibility review

| Area | Finding |
|------|---------|
| **App Store block RPC** | `users_have_active_block(a,b)` remains callable when caller is **in the pair**; third-party callers get `false` (no oracle). iOS may keep legacy RPC; web uses `users_have_active_block_with_peer`. |
| **Linked post/reel IDs** | Insert trigger asserts **ownership** of attached IDs only; sharing others’ **public** content via text/URL cards without attaching foreign `profile_post_id` / `reel_id` is unchanged. |
| **System messages** | Client `is_system=true` inserts blocked unless `app.allow_system_message` (leave RPC only). |
| **Push dedupe** | `dm_push_notify_ledger` inserts before emit; replay returns `already_scheduled` without double send. |

---

## Deferred findings — implementation recommendations (no changes in this pass)

### P4-11 — Private room invite metadata (`rooms_select_invite`)

- **Recommendation:** Replace broad `authenticated` SELECT on all private slugged rooms with **capability-only** access via `rpc_v1_trade_room_invite_lookup(slug)` (already exists). Drop or narrow `rooms_select_invite` to `owner_user_id = auth.uid() OR is_active_room_member(id, auth.uid())`.
- **Preserve:** iOS/Android deep links that resolve slug → preview via RPC, not table scan.
- **Regression:** Slug-scan adversarial test (authenticated user, random slug prefix) returns 0 rows from `rooms` table; RPC still returns preview card for known slug.

### P4-17 — Private Realtime typing channels

- **Recommendation:** Adopt Supabase **private channels** + Realtime Authorization JWT claims (`room_id` / `conversation_id` membership). Gate typing subscribe on same membership checks as `postgres_changes`.
- **iOS / web:** Ship client update that requests private channel config; fallback: disable typing events for non-members before enabling private channels globally.
- **Regression:** Non-member cannot receive `typing` broadcast on private room id (synthetic room fixture).

---

## Remaining blockers

1. **Phase 4B** private media buckets (P4-02) — plan only; prelaunch still fails public bucket/URL tests **by design**.
2. **BFF mark-read HTTP** — needs `TRADETRAXS_STAGING_APP_URL`.
3. **Guest showcase DM** — optional dedicated regression fixture.
4. **Production:** Apply `20261215130000` after approval; do not begin private-media migration until this follow-up is deployed.

---

## Rollback

1. `supabase/migrations/rollbacks/20261215130000_messaging_social_phase4a_channel_lobby_split_rollback.sql` (emergency; re-opens channel OR leak).
2. Re-apply `20261215120000` rollback for full Phase 4A revert if needed.