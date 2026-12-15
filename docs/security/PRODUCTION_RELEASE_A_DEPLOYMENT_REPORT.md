# Production Release A — Deployment Report

**Date:** 2026-12-13 (America/New_York)  
**Supabase project:** `fobudrkniacatvilbofw` (TradeTraxs, us-east-2)  
**Scope:** Release A only — no Release B, no private media flags, no historical media migration.

---

## 1. Deployed application

| Item | Value |
|------|--------|
| **Git `main` / `origin/main`** | `8a6808539b422e21bfd7b87cc5ec38127308a683` |
| **Merge** | Fast-forward `release/security-a` → `main` (3 commits) |
| **Pre-cutover baseline** | `f6ecada81beabd47547b0abdc81b19d8e669313f` (operator-verified Ready on Vercel before merge) |
| **Post-push prod smoke** | `https://www.tradetraxs.com/` → **200** |

**Note:** Confirm the **current** Vercel Production deployment shows commit **`8a680853`** in the dashboard (post-merge).

**Worktrees preserved:** primary `staging` checkout (dirty), `trade-journal-release-a`, `trade-journal-main-deploy`, `trade-journal-preservation-20261212-v2`, ios-modernization (unchanged by this deploy).

---

## 2. Production database migrations

All **eight** approved Release A migration bodies are applied. Supabase MCP records **runtime** `schema_migrations.version` timestamps (not filename timestamps).

| Order | Approved file | `schema_migrations` row | Notes |
|-------|---------------|-------------------------|--------|
| 1 | `20261212000000_trading_preferences_free_tier_enforcement` | `20261214014244` | Trigger `trading_preferences_enforce_free_tier` present |
| 2 | `20261213120000_entitlement_security_phase1` | `20261214014249` | `redeem_creator_access_code` — EXECUTE **postgres, service_role** only |
| 3 | `20261214120000_admin_security_phase2` | `20261214014300` **`release_a_admin_security_phase2_retry`** | First apply hit `schema_migrations_pkey` conflict; retry succeeded |
| 4 | `20261214140000_broker_security_phase3` | `20261214014253` | `broker_integration_connections` — no `anon`/`authenticated` table privileges |
| 5 | `20261215120000_messaging_social_security_phase4a` | `20261214063811` | Initial fail: `is_conversation_participant_secure` referenced before `CREATE`; **DDL reorder** (helper before RPCs) required for PostgreSQL |
| 6 | `20261215130000_messaging_social_phase4a_channel_lobby_split` | `20261214063845` | Applied successfully |
| 7 | `20261216120000_storage_b0_legacy_policy_cleanup` | `20261214063855` | Legacy global `Allow reads` / `Allow uploads` on `storage.objects` → **0** rows |
| 8 | `20261217120001_messaging_social_p4_11_rooms_select_invite` | `20261214063902` | `rpc_v1_trade_room_invite_lookup` — `authenticated` EXECUTE |

---

## 3. Post-migration security spot checks (read-only SQL)

| Check | Result |
|-------|--------|
| `entitlement_enforcement_enabled` | **`true`** (`app_monetization_settings.id = 1`) |
| `redeem_creator_access_code` | `anon` / `authenticated` **revoked** |
| `admin_list_admin_user_ids` | `authenticated` **grant**; `anon` **revoked** |
| DM / room message RPCs | `authenticated` **grant**; `anon` **revoked** |
| `rpc_v1_trade_room_invite_lookup` | `authenticated` **grant**; `anon` **revoked** |
| `traxpro_assert_feature_access(uuid, text)` | `authenticated` **EXECUTE** (no staging-style traxpro fix required on spot check) |
| `broker_integration_connections` | `anon` / `authenticated` **SELECT false** |
| B0 storage globals | No `Allow reads` / `Allow uploads` policies on `storage.objects` |
| Phase 4A artifacts | `dm_push_notify_ledger` **exists**; `is_conversation_participant_secure` **exists** |

**Not executed in this pass:** Full HTTP regression suites (entitlement, broker, messaging 4A, storage B0) against production with authorized test accounts — **operator / harness run recommended** using staging script patterns without touching real entitlements.

**Production env (Vercel):** Confirmed pre-migration pass — Supabase + Stripe keys present; **no** `TRADETRAXS_PRIVATE_*` in prod env listing; Release B flags **not** introduced.

**Backups:** Operator confirmed backup availability before cutover; record PITR timestamp in Supabase Dashboard → Database → Backups for runbook.

---

## 4. Deviations and follow-ups

1. **Migration #5 ordering fix:** The approved SQL file defined `rpc_v1_conversation_thread_message_row` before `is_conversation_participant_secure`, which fails on PostgreSQL at `CREATE FUNCTION` time. Production apply succeeded after moving the helper **above** P4-01 RPC DDL (same semantics). A matching file fix exists **uncommitted** in `trade-journal-main-deploy` only — **recommend cherry-picking to `main`/`release/security-a`** so repo order matches what ran in prod.
2. **Migration #3 registry name:** Applied as `release_a_admin_security_phase2_retry`, not filename `20261214120000_*`.
3. **MCP version ordering:** `20261214140000` broker row version `20261214014253` is **earlier** than admin retry `20261214014300`; both bodies applied successfully (broker before admin retry).

---

## 5. Remaining risks

- **Web/DB skew:** If Vercel were rolled back without SQL rollback, broker table revokes and RPC grant changes would remain — broker flows would break until web restored or SQL rolled back.
- **Phase 1 EXECUTE sweep:** Dashboard/analytics RPCs not exhaustively probed on prod; if user reports entitlement errors, evaluate staged fix `entitlement_phase1_traxpro_assert_execute_fix` pattern (staging precedent).
- **4A channel split:** Lobby vs conversation semantics changed — monitor DM/lobby edge cases.
- **B0 storage:** Legacy public URLs unchanged; uploads rely on bucket-scoped policies.
- **Disk:** Local developer disk was tight preflight (~1.7 GiB free); preservation snapshot still on disk.

---

## 6. Rollback instructions

**Web:** Redeploy previous Vercel Production deployment (`f6ecada8` or last known-good `dpl_*`). Does **not** revert database.

**Database:** Apply rollback scripts under `supabase/migrations/rollbacks/` **newest → oldest** for migrations **8 → 2**. Migration **#1:** drop trigger `trading_preferences_enforce_free_tier` and function `trading_preferences_enforce_free_tier()` manually if needed.

**Do not** automatically restore pre-remediation broad grants or disable enforcement without a targeted incident plan.

| Migration | Rollback file |
|-----------|----------------|
| 8 | `20261217120001_messaging_social_p4_11_rooms_select_invite_rollback.sql` |
| 7 | `20261216120000_storage_b0_legacy_policy_cleanup_rollback.sql` |
| 6 | `20261215130000_messaging_social_phase4a_channel_lobby_split_rollback.sql` |
| 5 | `20261215120000_messaging_social_security_phase4a_rollback.sql` |
| 4 | `20261214140000_broker_security_phase3_rollback.sql` |
| 3 | `20261214120000_admin_security_phase2_rollback.sql` |
| 2 | `20261213120000_entitlement_security_phase1_rollback.sql` |

---

## 7. Physical iOS checkpoint

**PAUSED** — awaiting operator confirmation that the **installed App Store** build works against this production backend (creator redeem via BFF, broker BFF, DM/room RPCs, `screenshots` / `message-audio` buckets, private room invite lookup).

---

## 8. Verification checklist (operator)

Use authorized test accounts and synthetic data only. Do **not** modify real user entitlements or read private user content.

- [ ] Authentication and profile creation
- [ ] Free and Pro entitlement behavior
- [ ] Creator redemption (BFF `POST /api/creator/redeem`)
- [ ] Administrator authorization
- [ ] Broker BFF (Tradovate / connections)
- [ ] Dashboard and analytics RPCs (traxpro dependencies)
- [ ] DM and room authorization
- [ ] Private room invitations (`rpc_v1_trade_room_invite_lookup`)
- [ ] B0 storage permissions and uploads (`bug-reports`, `email-assets`, DM buckets)
- [ ] **App Store iOS binary** — sign-off

---

*Generated after controlled Release A production deployment. Release B not deployed.*