# Phase 2 Report — Backend and Security Reconciliation

**Completed (investigation & preparation):** 2026-12-16  
**Branch:** `release/finalization-rc1` @ `2e5d9593` (docs uncommitted until operator commit)  
**Authority:** [`docs/audit/`](../audit/SYSTEM_AUDIT.md), DEC-01 (P4-17 forward-only **design** only)

---

## Executive summary

Phase 2 closed the **analysis and proposal** loop for P4-11/P4-17 split-brain (`AUD-MIG-002`), verified **staging** migration/schema state read-only (`vasclfbyzwlhngbiwiaq`), documented security posture (implemented vs deployed), dependency audit register, environment/flag matrix, and local contract-test evidence. **Stopped at approval gate** — no hosted SQL, no migration file commits, no dependency upgrades, no production access.

---

## Decisions

| ID | Topic | Status | Outcome |
|----|-------|--------|---------|
| **DEC-01** | Forward-only P4-17 migration design | **Authorized / done** | Proposed `17120002` helpers + manual Realtime RLS; see [`MIGRATION_EXECUTION_PLAN.md`](MIGRATION_EXECUTION_PLAN.md) |
| **DEC-02** | Staging vs repo migration filenames | **Partially resolved** | Staging applied **split** ledger names, not `17120000`/`17120001`; schema largely matches Release B intent |
| **DEC-03** | Staging deployment ordering for RC1 | **Pending** | Gap = manual P4-17 RLS only; B1/B2 already on staging |
| **EXEC-01–04** | Hosted / repo migration execution | **Blocked** | Await explicit approval |

---

## 1. Migration reconciliation

**Deliverable:** [`MIGRATION_EXECUTION_PLAN.md`](MIGRATION_EXECUTION_PLAN.md)

| Finding | Detail |
|---------|--------|
| P4-11 overlap | `20261217120000` lines 4–20 ≡ entire `20261217120001` (`rooms_select_invite`) |
| P4-17 delta | Helpers + `realtime.messages` policies in `17120000` lines 22–119 |
| Production | `17120001` applied (ledger variant documented); **no** P4-17, B1, B2 |
| Staging | P4-11 + helpers + B1/B2 present; **`realtime.messages` policies = 0** |
| Greenfield risk | Lexicographic order runs duplicate P4-11 if `17120000` not no-op’d |

**Rollback:** Existing `17120001` rollback; new rollback needed for proposed `17120002`; manual P4-17 per `supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql`.

**Local disposable DB:** No worktree `.pgdata-*` cluster; `supabase db reset` deferred to post **EXEC-02** (optional Phase 3).

---

## 2. Staging readiness

| Check | Result |
|-------|--------|
| Project identity | `vasclfbyzwlhngbiwiaq` via `load-staging-env.mjs` / `assertStagingSupabaseUrl()` |
| Migration history | Differs from repo **filenames**; functionally split P4-11 / P4-17 helpers / B1 / B2 |
| Schema spot checks | `private_media_objects`, B1 RPCs, `dm_push_notify_ledger`, `rooms_select_invite`, topic helpers — **present** |
| Gap | Hosted **Realtime** RLS for typing — **not applied** |
| Production fallback | **Not used** (policy) |

**Staging deployment proposal (no execution):**

1. Dashboard/manual: `P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql` (after confirming helpers exist — yes on staging).
2. Enable `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME` on staging web only.
3. Private media flags already documentable on staging; validate sign BFF + upload flows.
4. Do **not** re-apply P4-11 or B1/B2 SQL on current staging.

---

## 3. Security completion (implemented vs deployed)

| Area | Repo / tests | Production (documented) | Staging |
|------|--------------|-------------------------|---------|
| Release A (entitlement, admin, broker, 4A/4B storage contract) | Contract tests pass locally | Applied through P4-11 | Broader (B1/B2) |
| **Release B1** private media infra + RPCs | Implemented in SQL + web BFF | **Not deployed** | **Deployed** |
| **Release B2** ref migration | SQL + tests | **Not deployed** | **Deployed** (+ staging RPC variants) |
| **P4-17** typing/presence Realtime | Helpers in SQL; policies manual | **Not deployed** | Helpers yes; **RLS missing** |
| Private media authorization | `rpc_v1_authorize_private_media_read`, sign routes | Schema **missing** — flag must stay off | Runtime-verifiable when flags on |
| Messaging / room permissions | Phase 4A migrations + unit contracts | Release A subset | Extended |
| Broker credentials | Encryption + rate limits; staging guards on OAuth routes | Release A | Staging guards retained on RC1 |
| Admin authorization | `admin_list_admin_user_ids` + phase-2 contracts | Documented | On staging |
| Subscription enforcement | Entitlement phase 1 SQL + tests | On prod | On staging |
| Webhook verification | Stripe/Apple routes (static) | NOT RUNTIME VERIFIED in Phase 2 | — |
| Rate limiting | Broker API limits (merged from main) | Documented | Staging |

**Separation:** **Implemented** = migrations + application code + passing **local** contract tests. **Deployed** = ledger/schema on target project. **Runtime-verified** = requires hosted flags + HTTP/regression scripts (Phase 3: `test:release-a-regression` against staging URL).

---

## 4. Database type synchronization (`BL-P1-03`, `AUD-MIG-001`)

| Artifact | In staging schema (read-only) | In `lib/database.types.ts` |
|----------|------------------------------|----------------------------|
| `private_media_objects` table | Yes | **Missing** |
| `rpc_v1_register_private_media_object` | Yes | **Missing** |
| `rpc_v1_authorize_private_media_read` | Yes | Hand-added |
| `admin_list_admin_user_ids` | Yes | Hand-added |
| `dm_push_notify_ledger` | Yes | Present |
| B2 migration RPCs | Staging | **Not inventoried / likely missing** |

**Reliable process:** `npm run types:supabase` with `SUPABASE_PROJECT_ID=vasclfbyzwlhngbiwiaq` (staging) after operator approves; diff against app `rpc_v1_*` usage — **do not** broad manual edits without schema evidence.

**Current state:** `tsc` passes on RC1 due to partial hand patches + selective `Json` typing; Release B symbols still drift.

---

## 5. Dependency security

**Deliverable:** [`DEPENDENCY_SECURITY_REGISTER.md`](DEPENDENCY_SECURITY_REGISTER.md)

- **26** findings full tree; **16** in production tree (`npm audit --omit=dev`).
- Priority prod: `next@16.2.3`, `@sentry/nextjs@10.57.0`, transitive `sharp`, `ws`, `postcss`, `zod`.
- **No upgrades** performed.

---

## 6. Environment and feature flags

**Deliverable:** [`ENVIRONMENT_FLAG_MATRIX.md`](ENVIRONMENT_FLAG_MATRIX.md)

Covers local, staging, Vercel preview, production web, iOS dev/prod; Backend V2 and Release B private-media/typing flags; no secret values.

---

## 7. Validation (local)

| Command | Result (2026-12-16) |
|---------|---------------------|
| `npm run test:release-a-units` | **Pass** — entitlement, admin, broker, messaging-social-phase4, storage-phase4b contract suites (exit 0) |

Prior session (Phase 1 / early Phase 2): `tsc`, `npm run build`, `test:backend-v2` (379 tests) — see [`PHASE_1_REPORT.md`](PHASE_1_REPORT.md) §6.

**Not run:** Staging HTTP regressions (`test:release-a-regression`) — requires live staging URL + credentials (Phase 3). No production intrusive tests.

---

## 8. Blockers and remaining work

| Blocker | Owner action |
|---------|--------------|
| **EXEC-01** | Approve commit of `20261217120002` helpers migration |
| **EXEC-02** | Approve no-op `17120000` for greenfield CLI ordering |
| **EXEC-03** | Approve manual P4-17 on staging |
| **EXEC-04** | Approve any hosted `db push` / migration apply |
| Typegen | Approve staging-connected `types:supabase` + commit regenerated file |
| DEC-03 | Confirm staging flag rollout order after EXEC-03 |

---

## 9. Affected files (Phase 2)

**New / updated documentation only (no migration SQL committed):**

- `docs/finalization/PHASE_2_REPORT.md` (this file)
- `docs/finalization/MIGRATION_EXECUTION_PLAN.md`
- `docs/finalization/ENVIRONMENT_FLAG_MATRIX.md`
- `docs/finalization/DEPENDENCY_SECURITY_REGISTER.md`
- Updates: `PROGRESS_TRACKER.md`, `CHANGE_LOG.md`, `MASTER_FINALIZATION_PLAN.md`

**Proposed SQL (not in tree until EXEC-01/02):**  
`supabase/migrations/20261217120002_messaging_social_p4_17_realtime_topic_helpers.sql`, optional no-op edit to `20261217120000_*`.

---

## 10. Approval gate

Phase 2 **investigation and preparation** is complete. Do not execute hosted migration steps until **EXEC-01–04** are explicitly approved.