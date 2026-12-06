# 136 — I2-003 Database Correction Preparation

**Date:** 2026-12-06  
**Package:** I2-003 (preparation only — **approval gate**)  
**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-phase2-integration`  
**Branch:** `phase2/backend-integration`  
**Integration checkpoint:** `09ec0a2f1f079f37347749309233d23520bc8acd`  
**Parent:** [135-i2-002-integration-report](./135-i2-002-integration-report.md), [129-pre-batch-5-readiness-audit](./129-pre-batch-5-readiness-audit.md)

**Status:** Consolidated correction register and executable SQL prepared. **No database-changing SQL was executed** in this package.

---

## 1. Executive summary

I2-003 prepares a dependency-ordered, reviewable database correction package for Phase 2 backend integration blockers identified in doc 129 and confirmed on live staging probes. Three **P1** issues are reproduced on staging today: **P1-PROF-001** (`trades_public_read` grant debt), **P1-PROP-001** (`rpc_v1_prop_firm_bootstrap` invoker vs `trades.account_id`), and **P1-ROOM-001** (message-row RPC lacks room read predicate). **P2-RT-001** (realtime publication for `conversation_member_preferences`) is prepared as idempotent staging configuration.

Proposed SQL lives under `supabase/staging/corrections/i2-003/`. Shared security fixes **B01** and **B02** should be promoted to `supabase/migrations/` after PO approval. WP-000E fixture integrity **passes** (87 trades, P&L **6769.73**, MF1-01 **250.50**). P1-ROOM-001 remains **not fully closed** until I2-004 fixture-backed authorization tests run.

---

## 2. Staging isolation verification

| Check | Result |
|-------|--------|
| Staging project ref | `vasclfbyzwlhngbiwiaq` — session host confirmed in `staging:wp000e-verify` |
| Production ref blocked | `fobudrkniacatvilbofw` — `guard.mjs` / `i2-003-verify` reject prod URLs |
| WP-000E env guard | `TRADETRAXS_ENV=staging` required for seed/mutation scripts |
| Fixture credentials | Restored from main worktree into gitignored `fixtures/.credentials.local.json` (not committed) |
| Production credentials | Not loaded in integration `.env.local` (staging URL/keys only) |
| Automated migration deploy | No `.github` workflow applies migrations for this branch (manual / PO-gated apply only) |
| External integrations | Out of scope for I2-003; no activation performed |

---

## 3. Existing fixture verification (WP-000E)

**Command:** `TRADETRAXS_ENV=staging npm run staging:wp000e-verify` (2026-12-06)

| Anchor | Expected | Actual |
|--------|----------|--------|
| Primary trade count | 87 | **87** |
| Total P&L (wp000e fingerprints) | 6769.73 | **6769.73** |
| MF1-01 trade P&L | 250.50 | **250.50** |
| Free trader RLS (private trades) | blocked | **blocked** |
| Empty onboarding account trades | 0 | **0** |

Fixtures were **not** regenerated or expanded.

---

## 4. Confirmed database blockers (staging probes)

**Baseline probe:** `TRADETRAXS_ENV=staging npm run staging:i2-003-verify` (pre-apply — expected **fail**)

| ID | Symptom (staging) | Probe |
|----|-------------------|-------|
| P1-PROF-001 | `permission denied for view trades_public_read` | `rpc_v1_profile_bootstrap` / `s2-batch2-verify` |
| P1-PROP-001 | `permission denied for table trades` | `rpc_v1_prop_firm_bootstrap` / `e2-001-verify` |
| P1-ROOM-001 | Direct RPC callable without room membership check (code) | `verify:c2-room-message-row` leak **skipped** (no anchor) |
| P2-RT-001 | `conversation_member_preferences` not on `supabase_realtime` | `i2-003-verify` publication check **false** |

Note: `rpc_v1_profile_tab_trades_v2` **succeeds** on staging because pagination uses **SECURITY DEFINER** `profile_tab_trades_v2_page`; bootstrap remains **INVOKER** on `trades_public_read` paths from `20261001021500_profile_rpcs_safe_trade_reads.sql`.

---

## 5. Root causes

### P1-ROOM-001 — `rpc_v1_room_bootstrap_message_row`

| Field | Value |
|-------|-------|
| Object | `public.rpc_v1_room_bootstrap_message_row(uuid)` |
| Staging definition | `SECURITY DEFINER`; WHERE `m.id = p_message_id AND profile_is_visible_to_viewer(m.user_id)` only (`20261109143000_trade_room_voice_message_projection.sql`) |
| Authoritative rule | `room_messages` RLS + `rpc_v1_room_bootstrap`: `is_active_room_member(room_id, auth.uid()) OR can_read_trade_room_messages(room_id)` (`20260928170000_public_trade_room_message_read_access.sql`) |
| Gap | Direct RPC invocation bypasses room read boundary; profile visibility ≠ room authorization |
| iOS | No direct Swift consumer located; nested from room bootstrap / LiveKit paths — **signature unchanged** |

### P1-PROP-001 — `rpc_v1_prop_firm_bootstrap`

| Field | Value |
|-------|-------|
| Object | `public.rpc_v1_prop_firm_bootstrap()` — `SECURITY INVOKER` (`20261124130000_traxpro_premium_server_enforcement.sql`) |
| Failing reference | `SELECT … t.account_id … FROM public.trades t WHERE t.user_id = v_uid` |
| Authorization model | Owner-only rows via `user_id = auth.uid()`; TraxPro gate `traxpro_assert_feature_access` |
| Root cause | `account_id` is **not** in authenticated column grants by design (`20260930163000_trades_authenticated_journal_privacy.sql`). Invoker cannot read column; staging **007** also omits `source_account_id` vs production `20261005170000`. |
| iOS | `BackendV2Versioning.propFirm` — same RPC name/contract |

### P1-PROF-001 — Profile bootstrap / `trades_public_read`

| Field | Value |
|-------|-------|
| Object | `public.trades_public_read` (view, **security invoker**) + `rpc_v1_profile_bootstrap` (invoker) |
| Staging gap | `006_wp000e_staging_api_grants` loops `pg_tables` only — **views never granted**; `007` does not add `GRANT SELECT ON trades_public_read` |
| Repository definition | `GRANT SELECT ON public.trades_public_read TO anon, authenticated` (`20261005170000`) |
| Production (documented) | Grants expected present post-migration; **not queried** in I2-003 |

### P2-RT-001 — Messaging preference realtime

| Field | Value |
|-------|-------|
| Table | `conversation_member_preferences` — RLS `user_id = auth.uid()` (`20260716200000`) |
| Publication | No repo migration adds table to `supabase_realtime` (contrast `20261118153000_room_live_broadcast_realtime.sql`) |
| Column forward dep | `20261129170000` adds `is_pinned` — separate PO batch **C** |

---

## 6. Proposed SQL correction files

| File | Class | Issue |
|------|-------|-------|
| `supabase/staging/corrections/i2-003/A01-staging-trades-column-grants-reconcile.sql` | Staging-only | Column boundary parity with `20261005170000` |
| `supabase/staging/corrections/i2-003/A02-staging-trades-public-read-grants.sql` | Staging-only | P1-PROF-001 |
| `supabase/staging/corrections/i2-003/B01-p1-room-001-room-bootstrap-message-row.sql` | **Shared** | P1-ROOM-001 |
| `supabase/staging/corrections/i2-003/B02-p1-prop-001-prop-firm-bootstrap-owner-definer.sql` | **Shared** | P1-PROP-001 |
| `supabase/staging/corrections/i2-003/A03-p2-rt-001-conversation-member-preferences-realtime.sql` | Staging config (idempotent) | P2-RT-001 |
| `supabase/staging/bootstrap/008_p2_001_function_execute_hardening.sql` | Staging-only (existing) | Admin RPC EXECUTE revocation |

Each file includes preconditions, verification SQL, and rollback/containment comments.

---

## 7. Dependency ordering

1. **A01** (staging column grants) — optional but recommended before B02 validation of invoker paths  
2. **A02** (`trades_public_read`) — unblocks profile bootstrap  
3. **B01** (room message row) — independent; deploy before room RTV / production rooms  
4. **B02** (prop firm definer) — unblocks E2-001 prop path without widening table grants  
5. **A03** (realtime publication) — after forward **C** migration `20261129170000` if `is_pinned` not yet on staging  
6. **008** (function EXECUTE) — staging hardening; run after grants stable  
7. **Forward batch C** — per [98-proposed-staging-forward-migration-manifest](./98-proposed-staging-forward-migration-manifest.md)

---

## 8. Before / after privilege expectations

| Surface | Before (staging) | After (approved apply) |
|---------|------------------|-------------------------|
| `authenticated` → `trades_public_read` | **DENY** | **SELECT** (view only) |
| `authenticated` → `trades.account_id` | **DENY** | **DENY** (unchanged) |
| `rpc_v1_prop_firm_bootstrap` | INVOKER — fails on `trades` | DEFINER — owner rows only |
| `rpc_v1_room_bootstrap_message_row` | Any visible author message | Member or public open-join read |
| `conversation_member_preferences` realtime | Not published | Published; RLS still self-only |
| Blanket `authenticated` CRUD on public tables | **006/007** pattern | **Unchanged in I2-003** — see §12 |

---

## 9. Security implications

- **B01** closes IDOR-class direct RPC access for private room messages without removing `profile_is_visible_to_viewer` (blocked-user semantics preserved).  
- **B02** follows established owner-only definer pattern (`rpc_v1_trades_list_bootstrap_v2`, `rpc_v1_trade_owner_read`) — does **not** restore unrestricted `SELECT` on `trades`.  
- **A02** does not expose journal columns; invoker view enforces column projection + RLS.  
- **A03** does not broaden RLS; realtime payloads remain scoped to `auth.uid()`.  
- **P1-ROOM-001** is **not** classified fully resolved until I2-004 private-room message authorization tests execute.

---

## 10. Native iOS compatibility

| Correction | RPC / contract | Assessment |
|------------|----------------|------------|
| B01 | `rpc_v1_room_bootstrap_message_row(uuid)` | Same signature and JSON shape; null result for unauthorized (same as missing id) |
| B02 | `rpc_v1_prop_firm_bootstrap()` | Same payload; restores intended owner bootstrap |
| A02 | Profile bootstrap / tab trades | Aligns with production grants; iOS uses same RPC names in `BackendV2Versioning` |
| Forward C | Feed v2, trade summary session field, etc. | Coordinate smoke per doc 98 — no iOS repo changes in I2-003 |

---

## 11. Forward migration reconciliation (batch C)

Production ledger max (documented): `20261128002903`. **18** repo migrations after ledger — see doc **98**. Classification for I2-003:

| State | Items |
|-------|-------|
| **Required for Phase 2 web flags (deferred apply)** | Feed 11–14, trade summary 15, messages pin 16, analytics 17–18, AI coach 9→8→10, profile insights 1–2–6 as needed |
| **Skip if baseline matches prod** | `20261128150000` duplicate of prod audit |
| **Not replayed** | Full 512 migration directory |
| **Superseded / archive** | `archive/20261129020000_feed_copy_trade_rotating_rank.sql` — use manifest 13–14 instead |

Rotating-rank **activation** remains separate from DB preparation (fixture + runtime verification).

---

## 12. Table / function privilege hardening (deferred scope)

**007** replaces blanket `006` grants on `profiles`/`trades` but still grants **SELECT, INSERT, UPDATE, DELETE** on all other `public` tables to `authenticated`. **008** revokes EXECUTE on admin/integration RPCs only.

I2-003 **does not** perform broad privilege revocation (risk to native iOS). Recommended follow-up (PO-gated, inventory-driven):

- Narrow `profiles` column exposure for **guest billing** (see §14).  
- Column-level review: `subscription_status`, Stripe/Apple ids, `ai_credits`, affiliate balances, broker credentials.  
- SECURITY DEFINER audit for unqualified references and `PUBLIC` EXECUTE.

---

## 13. Verification scripts (post-approval sequence)

| Step | Command | Immediate? |
|------|---------|------------|
| Fixture integrity | `staging:wp000e-verify` | Yes |
| I2-003 consolidated | `staging:i2-003-verify` | Yes (after SQL) |
| Prop firm + anchors | `staging:e2-001-verify` | Yes |
| Profile social batch | `node supabase/staging/scripts/s2-batch2-verify.mjs` | Yes |
| C2 auth | `verify:c2-staging-auth` | Yes |
| Room message IDOR | `verify:c2-room-message-row` | **I2-004 fixtures** |
| DM cross-device unread | Manual dual-session | **I2-004 / RTV** |
| E2 extended tools | `staging:e2-003` … `e2-007` | After forward **C** as needed |

Use **authenticated fixture JWTs** only; service-role is not evidence of user access.

---

## 14. Remaining fixture dependencies (I2-004)

- Private room + membership + message anchor for **P1-ROOM-001** negative/positive matrix.  
- Moderation / revoke / ban personas.  
- Cross-device DM unread for **P2-RT-001** reconciliation.  
- Optional entitlement personas for TraxPro gates (prop firm already covered by `primary_pro`).

---

## 15. Unresolved product decisions

| Topic | Notes |
|-------|-------|
| **Guest billing columns** | E2-005 probe: showcase guest may read some `profiles` billing fields. `006`/`007` **grant** `subscription_status` etc. to `anon`. **No change** in I2-003 — PO must approve narrowing anon/authenticated column lists vs public profile contract. |
| **Guest entitlement behavior** | Unchanged. |
| **Broad authenticated table CRUD** | Staging 007 model — future hardening package. |
| **Feed rotating-rank feature flag** | DB deps in batch C; flag OFF until RTV. |

---

## 16. Approval table

| ID | Correction | Staging-only | Production-applicable | Approve apply? |
|----|------------|:------------:|:---------------------:|:--------------:|
| A01 | Trades column grant reconcile | ✓ | — (staging drift only) | PO |
| A02 | `GRANT SELECT ON trades_public_read` | ✓ | Likely already on prod | PO |
| B01 | Room message row read predicate | | ✓ **Required before prod rooms** | PO |
| B02 | Prop firm `SECURITY DEFINER` | | ✓ **Recommended** (invoker broken without column widening) | PO |
| A03 | Realtime publication prefs | ✓ | ✓ if missing on prod | PO |
| 008 | Function EXECUTE hardening | ✓ | — | PO |
| C | Forward migrations (doc 98) | | ✓ per file | **Separate PO batch** |

---

## Restrictions observed

No production queries, no migration apply, no grant/RLS/realtime execution, no fixture expansion, no I2-004, no native iOS or BFF changes, no push/deploy.

**Next step after PO approval:** Apply SQL on staging in §7 order, run §13 verification, then schedule production promotion for **B01** / **B02** via normal migration pipeline.