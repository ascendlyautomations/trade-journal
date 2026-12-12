# Final staging blocker resolution report

**Date:** 2026-12-12  
**Staging project ref:** `vasclfbyzwlhngbiwiaq` (verified via `NEXT_PUBLIC_SUPABASE_URL`, MCP `execute_sql`, and regression harness guards).  
**Production:** not accessed. No user media migrated outside synthetic fixtures.

---

## 1. P4-11 / P4-17 staging migration

### Supported paths (hosted Supabase)

| Component | Apply method | Staging state |
|-----------|--------------|---------------|
| **P4-11** `rooms_select_invite` | MCP `apply_migration` (`p4_11_rooms_select_invite_staging`) | **Applied** — qual is `owner_user_id = auth.uid() OR is_active_room_member(...)` |
| **P4-17 helpers** | MCP `apply_migration` (`p4_17_realtime_topic_helpers`) | **Applied** |
| **P4-17** `realtime.messages` RLS | **Manual** — project owner / `postgres` in SQL Editor | **Not applied** (`realtime_policy_count = 0`) |
| **B2 audit + RPCs** | MCP + prior `storage_b2_private_media_ref_migration` (audit table) | **Applied** — both `rpc_v1_b2_*` present |

### Atomicity of failed earlier attempt

The combined migration that failed on `realtime.messages` (**`must be owner of table messages`**) did **not** partially apply P4-11: pre-check showed the **legacy** `rooms_select_invite` predicate; post-apply check confirms the **narrow** policy only.

### Manual P4-17 (required for private typing authorization)

1. Open **Supabase Dashboard** → project **`vasclfbyzwlhngbiwiaq`** → **SQL Editor** (role with ownership of `realtime.messages`).
2. Run reviewed script: [`supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql`](../../supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql)  
   (canonical copy also in [`supabase/migrations/20261217120000_messaging_social_p4_11_17.sql`](../../supabase/migrations/20261217120000_messaging_social_p4_11_17.sql) § P4-17).
3. **Realtime → Settings:** disable **Allow public access** (private channels).
4. Staging web: `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME=1`, ensure `realtime.setAuth` before subscribe (already in web).
5. Verify:  
   `select policyname from pg_policies where schemaname = 'realtime' and tablename = 'messages';`  
   → expect `realtime_typing_broadcast_select_members` and `realtime_typing_broadcast_insert_members`.

**Residual until manual step + client flag:** public typing topics remain readable on legacy clients (documented in iOS handoff).

### Regression results (P4-11)

`test:messaging-social-phase4-regression` with local app:

- `p4_11.private_slug_direct_select_denied` — **PASS**
- `p4_11.invite_lookup_rpc_ok` — **PASS**

---

## 2. B2 room-message migration

### Design

- **`room_messages_before_update_guard` unchanged** for normal clients.
- Service-only **`rpc_v1_b2_apply_room_message_private_media_ref`** / **`rpc_v1_b2_rollback_room_message_private_media_ref`**:
  - `REVOKE PUBLIC`, `GRANT service_role` only.
  - Fixture tag must be `b2-synthetic-{run_id}` in `content`.
  - Validates `private_media_objects` registry + `room_id`.
  - Updates **only** media ref columns; `UPDATE` guarded by matching `room_id`, `user_id`, `content`, `created_at`.
  - Trigger disabled **only inside RPC** with `ENABLE` in `EXCEPTION` handler.
  - **`b2_private_media_migration_audit`** for apply/rollback.

Repo: [`supabase/migrations/20261217130000_storage_b2_private_media_ref_migration.sql`](../../supabase/migrations/20261217130000_storage_b2_private_media_ref_migration.sql)

### Synthetic rehearsal (`b33ff36c`)

| Step | Result |
|------|--------|
| Seed fixtures | OK |
| Execute | **5 migrated** (4 DM + **1 room `applied`**), 1 already-private, 1 missing object, 1 shared-path dedupe |
| Second execute (idempotency) | No duplicate storage copies |
| Rollback (room RPC) | **0 errors** |
| Re-execute after rollback | OK |

Artifact: `supabase/staging/artifacts/private-media-b2-rehearsal-b33ff36c-*.json`

---

## 3. HTTP regressions (local Next `:3001` + staging Supabase)

| Suite | Pass | Fail | Skip / deferred |
|-------|-----:|-----:|-----------------|
| Messaging phase 4 | **14** | 0 | **1** guest showcase |
| Entitlement phase 1 | **39** | 0 | **1** Apple JWS |
| Broker phase 3 | **6** | 0 | **3** (import allowlist unit-covered; rate-limit burst optional; disconnect lifecycle) |
| Storage 4B | **13** | 0 | 0 |
| Prelaunch adversarial | **10** | 0 | **1** (B3 `message-audio` public bucket) |

Wired **`resolveStagingAppBaseUrl()`** in entitlement + broker scripts.  
**Admin BFF delete** runs **before** admin row revocation (ordering fix).

**Deferred (external fixture):**

- `apple.sync.http` — requires StoreKit signed JWS (not in repo).

---

## 4. Adversarial contract tests

| Test | Resolution |
|------|------------|
| **Voice / `message-audio` public bucket** | Explicitly **skipped (deferred B3)** — assertion retained in skip body |
| **DM public screenshot URLs** | **Resolved in scope** — now asserts dual-stack: `uploadPrivateDmImage`, flag gate, `private_media_*` columns; legacy public path documented as B2/B4 sunset |

---

## 5. Canonical vs staging reconciliation

| Repo migration file | Staging apply |
|---------------------|---------------|
| `20261217120000_messaging_social_p4_11_17.sql` | P4-11 + helpers via MCP; **P4-17 RLS pending manual** |
| `20261217130000_storage_b2_private_media_ref_migration.sql` | Audit table + RPCs via MCP (`storage_b2_room_message_b2_*`) |

Record migrations in dashboard may use MCP names (`p4_11_rooms_select_invite_staging`, etc.) rather than filename timestamps — treat **`supabase/migrations/*.sql` as canonical** and align `schema_migrations` names on next `apply-forward-migrations.sh` run.

---

## 6. Remaining before production

1. **Manual P4-17** on staging → smoke private typing with flag on.  
2. **Production:** same migration order in [`FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md`](FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md).  
3. **B2 on real rows:** separate approval; use service RPC pattern (extend fixture tag gate for production run ids).  
4. **iOS:** dual-stack private media + invite RPC + optional private typing.

---

## 7. Production release manifest

Updated full multi-phase manifest: [`FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md`](FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md) (Phases 1–4A, B0–B4, hotfix split, read-only prod assessment procedure).