# Migration Execution Plan (proposal — no hosted execution)

**Branch:** `release/finalization-rc1` @ `2e5d9593`  
**Auth:** DEC-01 (forward-only P4-17 design). **Blocked:** hosted SQL until explicit approval after this gate.  
**References:** `AUD-MIG-002`, `BL-P0-02`, [`MIGRATION_RECONCILIATION.md`](../audit/MIGRATION_RECONCILIATION.md)

---

## 1. P4-11 / P4-17 overlap analysis

### 1.1 Files in repository

| File | Lines (purpose) |
|------|------------------|
| `20261217120001_messaging_social_p4_11_rooms_select_invite.sql` | **16 lines** — P4-11 `rooms_select_invite` policy only |
| `20261217120000_messaging_social_p4_11_17.sql` | **119 lines** — P4-11 policy (**duplicate**) + P4-17 helpers + `realtime.messages` RLS policies |

### 1.2 Exact overlap

**P4-11 (`rooms_select_invite`):** Lines 4–20 of `17120000` are **semantically identical** to the entirety of `17120001` (policy drop/create + comment). **No diff** in predicate: `owner_user_id = auth.uid() OR is_active_room_member(...)`.

**P4-17-only remainder in `17120000` (lines 22–119):**

| Artifact | Type |
|----------|------|
| `realtime_dm_conversation_id_from_topic(text)` | `public` function |
| `realtime_typing_room_id_from_topic(text)` | `public` function |
| `realtime_typing_broadcast_select_members` | policy on `realtime.messages` |
| `realtime_typing_broadcast_insert_members` | policy on `realtime.messages` |

**Manual script** `supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql` contains **only** the two `realtime.messages` policies (assumes helpers already exist).

### 1.3 Production history (documented, immutable)

- Applied: `20261217120001` equivalent as schema row `20261214063902` (`PRODUCTION_RELEASE_A_DEPLOYMENT_REPORT.md`).
- **Not applied on prod:** P4-17 helpers, `realtime.messages` RLS, B1, B2.

### 1.4 Staging history (verified read-only 2026-12-16)

**Project ref verified:** `vasclfbyzwlhngbiwiaq` via `assertStagingSupabaseUrl()`.

Staging did **not** record repo filenames `20261217120000` / `20261217120001`. Instead (202612-era ledger names):

| Staging `schema_migrations.name` | Maps to repo intent |
|----------------------------------|---------------------|
| `p4_11_rooms_select_invite_staging` | P4-11 |
| `p4_17_realtime_topic_helpers` | P4-17 **helpers only** (public functions) |
| `storage_b1_*`, `storage_b2_*`, etc. | Release B |

**Staging spot checks:**

| Check | Result |
|-------|--------|
| `private_media_objects` | present |
| `dm_push_notify_ledger` | present |
| `rpc_v1_register_private_media_object` | present |
| `rpc_v1_authorize_private_media_read` | present |
| `realtime_*_from_topic` functions | present |
| `rooms_select_invite` policy | present (1) |
| `realtime.messages` policies | **0** — manual P4-17 RLS **not applied** on hosted Realtime |

**DEC-02 status:** **Partially resolved** — staging never applied combined file `17120000`; P4-11/P4-17 were split in staging ledger. Repo lexicographic ordering risk remains for **new** environments only.

---

## 2. Forward-only proposal (DEC-01)

### 2.1 Goals

1. **Never edit** applied migration bodies (`20261217120001_*`, prod Release A stack).
2. **Never re-run** P4-11 DDL on environments that already have `rooms_select_invite` (prod, staging).
3. Ship P4-17 in **forward** migrations + **manual** Realtime owner step per manifest.

### 2.2 Proposed new migration file (not yet committed — approval gate)

**Filename:** `supabase/migrations/20261217120002_messaging_social_p4_17_realtime_topic_helpers.sql`

**Content:** Extract lines 22–62 from `20261217120000` (both `realtime_*_from_topic` functions + grants). **Exclude** `realtime.messages` policies (hosted-owner/manual).

**Optional second file (if policies ever run via migration API on self-hosted Postgres with `realtime` ownership):**  
`20261217120003_...` — policies only — **not recommended** for Supabase hosted; use manual script instead.

### 2.3 Proposed handling of `20261217120000` (requires separate approval to edit file)

**Problem:** `supabase migration up` on empty DB runs `17120000` **before** `17120001`, re-applying P4-11 and conflicting with prod ordering.

**Option A — no-op replacement (recommended for greenfield CLI):**

Replace body of `20261217120000_messaging_social_p4_11_17.sql` with:

```sql
-- Deprecated: P4-11 moved to 20261217120001; P4-17 helpers to 20261217120002.
-- Preserves migration version slot for environments that already applied this filename (none on prod/staging ledger).
select 1;
```

**Option B — manifest skip:** Keep file; operators skip `17120000` when `17120001` present (error-prone).

**Do not execute Option A until operator confirms no environment registered `20261217120000` in `schema_migrations`.** Prod/staging: **none found**.

### 2.4 Rollback

| Layer | Procedure |
|-------|-----------|
| P4-11 | `rollbacks/20261217120001_messaging_social_p4_11_rooms_select_invite_rollback.sql` — restores legacy invite predicate |
| P4-17 helpers | New rollback file dropping `realtime_dm_conversation_id_from_topic`, `realtime_typing_room_id_from_topic` |
| P4-17 Realtime RLS | Drop policies per manual script comments; re-enable public Realtime if emergency |
| B1/B2 | Existing `rollbacks/` for B0–B2; B2 rollback RPC on staging |

### 2.5 Deployment ordering by environment

#### Production (`fobudrkniacatvilbofw`) — forward only

| Step | Action | Already done? |
|------|--------|----------------|
| 1–8 | Release A stack incl. `17120001` | **Yes** (documented) |
| 9 | Apply **`17120002`** (P4-17 helpers) when approved | No |
| 10 | Manual P4-17 on `realtime.messages` + disable public Realtime channels | No |
| 11–14 | B1 migrations (3 files) | No |
| 15 | B2 migration | No |
| Web | Flags off until step 11+ validated | Documented off |

#### Staging (`vasclfbyzwlhngbiwiaq`)

| Step | Action |
|------|--------|
| Repo sync | **No SQL required** for P4-11/B1/B2/helpers — already in ledger |
| Gap | Run **manual P4-17** SQL in Dashboard (0 policies today) |
| Flags | Enable private media / typing on staging web only after manual step |
| Fresh staging reset | Use repo manifest with `17120000` no-op + `17120001` + `17120002` ordering |

#### Local / CI disposable DB

- Use `supabase db reset` after Option A no-op committed, or apply manifest order through B2 for Release B tests.
- **No local `.pgdata-*` benchmark cluster** found in worktree during Phase 2 — optional Phase 3.

---

## 3. Release B1/B2 (repo files, not prod)

| Order | File | Staging | Production |
|-------|------|---------|------------|
| B1a | `20261216130000_storage_b1_private_media_infrastructure.sql` | Applied | Not |
| B1b | `20261216140000_storage_b1_private_media_path_folder_fix.sql` | Applied | Not |
| B1c | `20261216150000_messaging_private_media_rpc_projection.sql` | Applied | Not |
| B2 | `20261217130000_storage_b2_private_media_ref_migration.sql` | Applied (+ staging-only B2 RPC migrations) | Not |

**Prerequisite:** B0 on prod **done**. Web private-media BFF on RC1 requires B1 schema before production enablement.

---

## 4. Approval gate (stop here)

| ID | Action | Approved? |
|----|--------|-----------|
| **EXEC-01** | Commit `20261217120002` migration file (helpers only) | Pending |
| **EXEC-02** | Apply Option A no-op to `17120000` | Pending |
| **EXEC-03** | Run manual P4-17 on staging | Pending |
| **EXEC-04** | Any `supabase db push` / hosted migration apply | **Blocked** |

---

## 5. Compatibility matrix

| Environment | `17120000` repo file | `17120001` | P4-17 helpers | P4-17 RLS | B1/B2 |
|-------------|---------------------|------------|---------------|-----------|-------|
| Production | N/A (not in ledger) | Applied (as `17120001`) | Missing | Missing | Missing |
| Staging | N/A | Via `p4_11_*` name | Applied | **Missing** | Applied |
| Greenfield CLI | **Risk** if not no-op | Apply | Apply `17120002` | Manual | Optional manifest |