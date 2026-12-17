# Phase 2C Report — Controlled Staging Security Execution

**Branch:** `release/finalization-rc1` @ `d81c6d59`  
**Staging ref:** `vasclfbyzwlhngbiwiaq` (verified via `assertStagingSupabaseUrl()` + regression harnesses)  
**Date:** 2026-12-16

---

## Summary

| Track | Status |
|-------|--------|
| **EXEC-04** (`20261217120002` helpers) | **Complete** — SQL applied via single-file `psql`; idempotent verification |
| **EXEC-03** (Realtime `realtime.messages` RLS) | **Blocked** — `42501: must be owner of table messages` (postgres session + Supabase MCP `apply_migration`) |
| **Dashboard Realtime settings / Vercel typing flag** | **Not executed** — depends on EXEC-03; no deployment authorization |
| **Runtime typing/presence matrix (Realtime)** | **Not executed** — policies absent |
| **Staging RPC/SQL regressions** | **Pass** (synthetic accounts) |
| **Local unit tests** | **Pass** |

**Phase 3 staging activation:** **Not safe** for P4-17 typing until EXEC-03 completed by **Dashboard SQL Editor** (owner role) + config steps in [`P4-17_STAGING_REALTIME_EXECUTION_PLAN.md`](P4-17_STAGING_REALTIME_EXECUTION_PLAN.md).

---

## 1. Preflight

| Check | Result |
|-------|--------|
| Git branch | `release/finalization-rc1` |
| Git commit | `d81c6d59` |
| Working tree | Clean |
| Staging ref | `vasclfbyzwlhngbiwiaq` |
| Production | Not accessed |

### Pre-change state (captured)

| Item | Before |
|------|--------|
| `schema_migrations` P4-17 | `20261212204122` / `p4_17_realtime_topic_helpers` (not filename `17120002`) |
| `schema_migrations` row `20261217120002` | **Absent** |
| `realtime.messages` RLS enabled | `true` |
| `realtime.messages` policies | **0** |
| Helper functions | Present |

Designated synthetic regression users: created per-run by staging scripts (`msg4a-regression+*@staging.tradetraxs.invalid`, etc.). Fixture users: `wp000e` manifest (`b9da7b2d-…` primary).

---

## 2. EXEC-04 — Apply `20261217120002`

**Method:** Narrow scope only — `psql "$TRADETRAXS_STAGING_DATABASE_URL" -v ON_ERROR_STOP=1` with file:

`supabase/migrations/20261217120002_messaging_social_p4_17_realtime_topic_helpers.sql`

**Not used:** `supabase db push`, `apply-forward-migrations.sh`, ledger insert, MCP migration repair.

**Outcome:** `apply_status 0` — `CREATE FUNCTION`, `REVOKE`, `GRANT`, `COMMENT` (×2).

### Post-apply verification

| Check | Result |
|-------|--------|
| `realtime_dm_conversation_id_from_topic` | Exists, `SECURITY DEFINER`, `search_path=public, pg_temp` |
| `realtime_typing_room_id_from_topic` | Same |
| Grants | `authenticated` + `service_role` EXECUTE (expected on hosted) |
| Ledger `20261217120002` | **Still absent** — semantic equivalent already recorded as `p4_17_realtime_topic_helpers`; **no ledger rewrite** per authorization |

**Rollback (helpers):** `supabase/migrations/rollbacks/20261217120002_*_rollback.sql` — only if helpers must be removed; would break policies once EXEC-03 applied.

---

## 3. EXEC-03 — Realtime authorization (blocked)

**Attempted:**

1. `psql` + `P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql` → `ERROR: must be owner of table messages`
2. Supabase MCP `apply_migration` (`p4_17_realtime_messages_typing_rls_staging`) → same error
3. MCP `execute_sql` (read) → policies still `[]`

**Cause:** On hosted Supabase, `realtime.messages` is not owned by the direct `postgres` pooler role used in `TRADETRAXS_STAGING_DATABASE_URL`. Policy DDL requires **SQL Editor** session with table owner (documented in manual script header).

**Post-attempt state:** Unchanged — **0** policies.

### Operator unblock (staging only)

1. Supabase Dashboard → **SQL Editor** → paste [`supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql`](../../supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql) → run.
2. Verify: `select policyname from pg_policies where schemaname='realtime' and tablename='messages';` → 2 rows.
3. Realtime settings: disable public access for **private** channels (only if clients use `private: true` — see `lib/messaging/privateTypingChannelConfig.ts`).
4. Staging Vercel: `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME=1` after policy verify.
5. Re-run Realtime typing matrix (§5 below).

**Rollback (policies):**

```sql
drop policy if exists realtime_typing_broadcast_select_members on realtime.messages;
drop policy if exists realtime_typing_broadcast_insert_members on realtime.messages;
```

Emergency only: `alter table realtime.messages disable row level security;` (weakens model).

---

## 4. Runtime validation results

### 4.1 Staging synthetic regressions (post EXEC-04)

| Suite | Pass | Fail | Skip | Artifact |
|-------|------|------|------|----------|
| `test:messaging-social-phase4-regression` | 12 | 0 | 2 | `supabase/staging/artifacts/messaging-social-phase4-regression-fce3e48a.json` |
| `test:entitlement-phase1-regression` | 36 | 0 | 4 | `...-b47ece4a.json` |
| `test:broker-phase3-regression` | 4 | 0 | 4 | `...-2cda11e3.json` |
| `test:storage-phase4b-regression` | 12 | 0 | 0 | `...-d5bc90d9.json` |

**Messaging highlights (authorized / unauthorized):**

- DM message-row RPC: participants allowed; stranger + unauthenticated denied.
- Removed participant denied (RLS).
- P4-11 room metadata: private slug SELECT denied; invite lookup RPC OK.
- Room banned member insert denied.

**Skips (environment):** BFF HTTP tests need `TRADETRAXS_STAGING_APP_URL` or local Next on `:3001` — not run in 2C.

### 4.2 Realtime typing / presence matrix

**Not run** — EXEC-03 policies not applied. Postgres CDC for `messages` remains governed by `public` RLS (regression covers RPC path).

### 4.3 Local tests

| Command | Result |
|---------|--------|
| `npx tsc --noEmit` | Pass |
| `test:messaging-social-phase4-units` (incl. P4-17) | 13 pass |
| `test:release-a-units` | Pass |
| `test:backend-v2` | 379 pass |

---

## 5. EXEC-02 / migration history

- **`20261217120000`:** Not modified.
- **Ledger:** No insert of `20261217120002` on staging (would duplicate logical P4-17 with existing `p4_17_realtime_topic_helpers` row).
- **Greenfield:** Documented in [`PHASE_2B_REPORT.md`](PHASE_2B_REPORT.md) §3 — prod forward uses `17120002`; staging uses legacy ledger names until optional alignment approved.

---

## 6. Production prerequisites (unchanged)

1. Apply `17120002` on production (forward).
2. Dashboard/manual P4-17 on production Realtime owner.
3. B1/B2 manifest per Release B.
4. Private media + typing flags off until validated.

---

## 7. Blockers

| ID | Blocker | Owner action |
|----|---------|--------------|
| **2C-BLK-01** | `realtime.messages` policy DDL permissions | Dashboard SQL Editor apply manual script |
| **2C-BLK-02** | Realtime private-channel dashboard toggle | After policies; confirm client `private: true` |
| **2C-BLK-03** | Staging typing env flag | Vercel staging env (not authorized in 2C) |
| **2C-BLK-04** | BFF HTTP regressions | Provide staging preview URL or local Next + staging Supabase |

---

## 8. Phase 3 gate

**May begin** for non–P4-17 tracks (HTTP regressions with app URL, analytics flags ladder) **only after** operator completes **2C-BLK-01** and re-validates typing. **Do not** enable production flags or unrelated migrations.