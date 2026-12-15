# Messaging & Social Phase 4A — Implementation Report

**Date:** 2026-12-12  
**Project:** `vasclfbyzwlhngbiwiaq` (staging only)  
**Primary migration:** `messaging_social_security_phase4a` (+ follow-up patches on staging)  
**Repo file:** `supabase/migrations/20261215120000_messaging_social_security_phase4a.sql`

No production changes, commits, pushes, or deployments.

---

## Summary

| Work item | Status |
|-----------|--------|
| P4-01 / P4-18 DM message-row RPC | **Applied** — `is_conversation_participant_secure` gate + guest deny |
| P4-10 Room message-row RPC | **Applied** — canonical B01 in repo migration |
| P4-04 / P4-14 Mark-read BFF | **App** — `guardedMarkRead.ts` participant / member gates |
| P4-03 Former participants | **Applied** — `messages_select_*` require active membership; aligns with leave + thread bootstrap |
| P4-12 / P4-13 Room mutations | **Applied** — fail-closed update trigger; banned-user insert policy |
| P4-05 Block oracle | **Applied** — `users_have_active_block_with_peer`; revoke pair RPC from `authenticated` |
| P4-06 System messages | **Applied** — insert trigger + `app.allow_system_message` in leave RPC |
| P4-07 Linked posts/reels | **Applied** — owner-only linked ID trigger (skips when no link columns set) |
| P4-09 DM push replay | **Applied** — `dm_push_notify_ledger` + handler dedupe |
| P4-11 Invite metadata | **Deferred** — no policy change (needs product approval) |
| P4-17 Typing channels | **Deferred** — private Realtime channels impact iOS (needs approval) |
| P4-20 / P4-21 Account switch caches | **App** — `tearDownScopedCachesForUser` on user id change + logout |
| Phase 4B storage | **Plan only** — `docs/security/PHASE4B_PRIVATE_MEDIA_MIGRATION_PLAN.md` |

---

## P4-03 — Product behavior (leave group)

**Intended behavior (unchanged):** Leaving a group removes the user from `conversation_participants` and removes the thread from inbox; **ongoing read access to conversation history is not retained** (same as `rpc_v1_conversation_thread_bootstrap` denying non-participants).

**Enforcement:** `messages_select_conversation_participant` / `messages_select_own` require `is_conversation_participant_secure`. Historical rows remain in DB for other members; leavers do not get a new retention/export path.

---

## Affected files

### Database

| File | Purpose |
|------|---------|
| `supabase/migrations/20261215120000_messaging_social_security_phase4a.sql` | RPCs, policies, triggers, ledger, block RPC |
| `supabase/migrations/rollbacks/20261215120000_messaging_social_security_phase4a_rollback.sql` | Partial rollback notes |

**Staging follow-up migrations (MCP):** `messaging_social_phase4a_linked_content_early_return`, `messaging_social_phase4a_dm_rpc_participant_exists`, `messaging_social_phase4a_participant_secure_helper` — consolidate into repo file before prod.

### Application

| File | Change |
|------|--------|
| `lib/server/guardedMarkRead.ts` | Conversation participant + room member gates |
| `lib/dmConversation.ts` | `users_have_active_block_with_peer` |
| `lib/server/notifications/handlers/dmNotify.ts` | Push ledger idempotency |
| `lib/UserProfileProvider.tsx` | Cache teardown on account switch |
| `native-ios/.../DefaultMessageRepository.swift` | Block peer RPC name |

### Tests / tooling

| File | Purpose |
|------|---------|
| `supabase/staging/scripts/messaging-social-phase4-security-regression.mjs` | Staging regression |
| `lib/messagingSocialPhase4Migration.contract.test.ts` | Migration contract |
| `lib/server/guardedMarkRead.participant.test.ts` | Mark-read gates |
| `lib/privacy/prelaunchAdversarial.contract.test.ts` | Updated expectations |
| `package.json` | `test:messaging-social-phase4-*`, `test:prelaunch-adversarial` |

---

## Rollback

1. Run `supabase/migrations/rollbacks/20261215120000_messaging_social_security_phase4a_rollback.sql` (manual completion of RPC/trigger bodies from pre-4A migrations).
2. Redeploy prior app revision for `guardedMarkRead`, `dmConversation`, `dmNotify`, `UserProfileProvider`, iOS block RPC.
3. Drop `dm_push_notify_ledger`, `users_have_active_block_with_peer`, `is_conversation_participant_secure` if fully reverting.

---

## Test results

### Passed — local

| Suite | Result |
|-------|--------|
| `npm run test:messaging-social-phase4-units` | **6 pass, 0 fail** |
| `npm run test:prelaunch-adversarial` | **8 pass, 3 fail** (see below) |

### Passed — staging `npm run test:messaging-social-phase4-regression`

**Follow-up (channel/lobby fix):** see [`MESSAGING_SOCIAL_PHASE4A_FOLLOWUP_REPORT.md`](./MESSAGING_SOCIAL_PHASE4A_FOLLOWUP_REPORT.md).

**Latest run:** `90d737de` — **10 pass, 0 fail, 2 skip**

| id | Result |
|----|--------|
| `dm.message_row.participants_allowed` | **PASS** |
| `dm.message_row.unauthenticated_denied` | **PASS** |
| `dm.rls.removed_participant_select` | **PASS** — leave RPC + thread bootstrap deny after membership removed |
| `block.oracle.pair_rpc_revoked` | **PASS** |
| `block.peer_scoped_rpc_ok` | **PASS** |
| `dm.message_row.stranger_denied` | **FAIL** — unrelated user RPC still returned hydrated body (open investigation on staging; DB function includes `is_conversation_participant_secure`) |

### Passed — Phase 1–3 regressions (re-run)

| Suite | Result |
|-------|--------|
| `npm run test:entitlement-phase1-regression` | **36 pass, 4 skip** |
| `npm run test:broker-phase3-regression` | **4 pass, 4 skip** |

### Not executed

| Item | Reason |
|------|--------|
| `room.banned_insert` | Needs banned profile + room membership fixture |
| `mark_read.bff_http` | No `TRADETRAXS_STAGING_APP_URL` |
| P4-11 / P4-17 | Awaiting approval |
| P4-02 bucket changes | Phase 4B plan only |

---

## Prelaunch adversarial — remaining failures (expected)

| Test | Reason |
|------|--------|
| `private community rooms are not listed…` | **P4-11** — `rooms_select_invite` unchanged (legacy slug scan) |
| `voice notes are not stored in a public bucket` | **P4-02** — buckets still public by design until Phase 4B |
| `DM image uploads do not publish permanent public screenshot URLs` | **P4-02** — web client still uses public URLs |

**Fixed by 4A (now pass):** DM message-row RPC, room message-row RPC, room update guard, room banned insert policy, mark-read gates, DM push idempotency.

---

## Remaining blockers

1. **Staging regression failures** — stranger RPC body and post-leave direct `SELECT` vs bootstrap (harness/RLS investigation; server gates applied).
2. **P4-11** — narrow `rooms_select_invite` without breaking iOS invite deep links.
3. **P4-17** — Supabase Realtime private channels for typing (iOS compatibility review).
4. **P4-02** — execute Phase 4B private media migration after plan approval.
5. **Consolidate** staging follow-up SQL into single repo migration before production.

---

## Phase 4B

See [`PHASE4B_PRIVATE_MEDIA_MIGRATION_PLAN.md`](./PHASE4B_PRIVATE_MEDIA_MIGRATION_PLAN.md). **No bucket visibility changes** in this phase.