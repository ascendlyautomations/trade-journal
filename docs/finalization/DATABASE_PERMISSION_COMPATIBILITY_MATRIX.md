# Database Permission Compatibility Matrix

**Baseline production client:** App Store iOS 1.1 + `origin/main` @ `8a680853` (Release A)  
**Candidate:** `release/finalization-rc1` repository + Release B migrations **not** on production (documented)  
**Sources:** `supabase/migrations/*`, [`FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md`](../security/FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md), [`RELEASE_A_READINESS_REPORT.md`](../security/RELEASE_A_READINESS_REPORT.md), contract tests `test:release-a-units`

---

## Summary by program

| Program | On prod (documented) | On staging (documented) | In RC1 repo | iOS 1.1 impact if applied to prod |
|---------|----------------------|-------------------------|-------------|-----------------------------------|
| Phase 1 entitlement | Yes | Yes | Yes | **CONDITIONAL** — EXECUTE on analytics RPCs; redeem via BFF only **PASS** |
| Phase 2 admin | Yes | Yes | Yes | **PASS** — iOS doesn't call admin RPCs |
| Phase 3 broker | Yes | Yes | Yes | **PASS** — BFF-only broker |
| Phase 4A messaging/rooms | Yes | Yes | Yes | **CONDITIONAL** — tighter participant reads |
| B0 storage cleanup | Yes | Yes | Yes | **PASS** for `screenshots` / scoped policies |
| P4-11 rooms SELECT | Yes (`17120001`) | Yes | + `17120000` overlap file | **PASS** — invite RPC |
| B1 private media | **No** | Yes | RC1-only vs `main` | **BLOCKER** if uploads forced without iOS |
| B2 ref migration | **No** | Yes | RC1-only | **DEFER** until batch job |
| P4-17 helpers (`17120002`) | **No** | Applied (helpers) | RC1 commit `3be21444` | **PASS** if RLS not enabled yet |
| P4-17 Realtime RLS | **No** | **No** (blocked) | Manual SQL | **CONDITIONAL** — legacy typing until flag |

---

## Detailed changes (high priority)

### Release A — Phase 1 entitlement (`20261213120000`)

| Object | Previous | Candidate | Security reason | Web | iOS | Function OK? | Regression? | Mitigation |
|--------|----------|-----------|-----------------|-----|-----|--------------|-------------|------------|
| `redeem_creator_access_code` RPC | `authenticated` EXECUTE | Revoked / service role | Stop client-side redeem abuse | BFF `/api/creator/redeem` | Uses BFF only | Yes via BFF | **No** for 1.1 | — |
| `profiles` INSERT | Permissive | `auth.uid()` + column guards | Stop mass profile spam | Signup | Own row | Yes | **No** | — |
| `trading_preferences` | Unrestricted writes | Free-tier enforcement trigger | Monetization integrity | Settings | Direct upsert | **CONDITIONAL** | Possible Free reject | Expected product behavior |
| Broad RPC EXECUTE | Varied | Reconciliation grant/deny | Least privilege | Many V2 routes | Shipped RPC set | **RTV** | Missing EXECUTE on analytics | Post-deploy iOS smoke |

### Phase 2 admin (`20261214120000`)

| Object | Previous | Candidate | iOS | Verdict |
|--------|----------|-----------|-----|---------|
| `admin_list_users` etc. | `authenticated` | Admin-gated / revoked | Not used | **PASS** |

### Phase 3 broker (`20261214140000`)

| Object | Previous | Candidate | iOS | Verdict |
|--------|----------|-----------|-----|---------|
| `broker_integration_connections` | Client SELECT possible | Revoked | BFF only | **PASS** |

### Phase 4A messaging (`20261215120000`, `20261215130000`)

| Object | Previous | Candidate | Web | iOS | Verdict |
|--------|----------|-----------|-----|-----|---------|
| DM message rows | Looser visibility | Participant-scoped bootstraps | Messaging V2 | Thread bootstrap | **CONDITIONAL** — non-participant sees empty |
| `users_have_active_block` | Callable | Caller must be in pair | Web wrapper RPC | Legacy RPC kept | **PASS** |
| Room lobby/channel split | — | Membership enforced | Rooms | Room bootstrap | **CONDITIONAL** |

### B0 storage (`20261216120000`)

| Object | Previous | Candidate | iOS | Verdict |
|--------|----------|-----------|-----|---------|
| Legacy `using (true)` policies | Present | Dropped | Public uploads to `screenshots` | **PASS** — folder policies remain |

### P4-11 (`20261217120001` prod / `17120000` repo overlap)

| Object | Previous | Candidate | Security | iOS | Verdict |
|--------|----------|-----------|----------|-----|---------|
| `rooms` SELECT by slug | Enumeration | `rooms_select_invite` policy | Stop slug scan | Uses `rpc_v1_trade_room_invite_lookup` | **PASS** |

### Release B — B1 (`20261216130000`–`16150000`) — **not on prod**

| Object | Candidate permission | Web | iOS 1.1 | Verdict |
|--------|---------------------|-----|---------|---------|
| `private_media_objects` | RLS owner/participant | Register + sign BFF | Not referenced | **PASS** while legacy URLs used |
| `rpc_v1_register_private_media_object` | `authenticated` EXECUTE | Upload path | N/A | **DEFER** |
| `rpc_v1_authorize_private_media_read` | `authenticated` EXECUTE | Sign BFF | N/A | **DEFER** |
| Storage `dm-attachments`, `dm-audio`, `room-attachments` | Private buckets | Flag-gated upload | Still uses `screenshots` / public audio | **BLOCKER** if prod enables private-only without client update |

### P4-17 (`20261217120002` + manual RLS)

| Object | Candidate | Staging | Prod | iOS |
|--------|-----------|---------|------|-----|
| `realtime_dm_conversation_id_from_topic` | SECURITY DEFINER, `authenticated` EXECUTE | Present | Missing | Unused until private typing |
| `realtime.messages` policies | Membership-based SELECT/INSERT | **0 policies** | Missing | Legacy channels |

**Security:** Do **not** disable RLS to satisfy old clients; keep typing flag OFF until policies exist.

### B2 (`20261217130000`)

| Object | Purpose | iOS 1.1 |
|--------|---------|---------|
| Service RPCs for ref migration | Backfill private refs | **DEFER** — read-only legacy URLs |

---

## Storage & signed media

| Path | Prod today | After B1 on prod (if applied) | iOS 1.1 |
|------|------------|-------------------------------|---------|
| DM image `screenshots/...` public URL | Works | Still works if dual-stack | **PASS** |
| New private path only | N/A | Sign BFF required | **BLOCKER** without app update |
| Trade screenshots | `screenshots` journal | Unchanged | **PASS** |

---

## Realtime authorization (P4-17)

| Capability | Before | After manual apply | iOS 1.1 | Safe default |
|------------|--------|-------------------|---------|--------------|
| Public typing topics | Exposed | Should disable public access | May still use legacy | Flag OFF |
| Private typing | N/A | Policy-gated | Needs newer client + flag | **RTV** |

Files: `supabase/staging/manual/P4-17_REALTIME_MESSAGES_MANUAL_APPLY.sql`, `lib/messaging/privateTypingChannelConfig.ts`

---

## Billing / entitlement (DB)

| Mechanism | Change | iOS | Web RC1 |
|-----------|--------|-----|---------|
| `profile_is_pro_user()` / enforcement | Phase 1 | Indirect via API snapshot | `/api/billing/entitlement` |
| Protected entitlement columns | INSERT/UPDATE guards | Updates own profile fields only | **CONDITIONAL** |

---

## Contract test evidence (static)

`npm run test:release-a-units` on RC1 @ `4f872cec`: **pass** (2026-12-16 audit) covering entitlement, admin, broker, messaging 4A, storage 4B migration contracts.

This validates **SQL file intent** — **not** hosted permission drift.

---

## Safe transitional patterns (no insecure rollback)

| Problem | Safer approach |
|---------|----------------|
| iOS needs room slug lookup | Keep `rpc_v1_trade_room_invite_lookup` (already standard) |
| iOS needs media | Keep public read path until dual-stack build ships; flags OFF |
| Analytics EXECUTE missing | Targeted `GRANT EXECUTE` on shipped RPC list — **not** broad `PUBLIC` |
| Typing broken after P4-17 | Complete manual RLS before enabling `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME` |

---

## Blockers for production permission apply

| ID | Blocker | Remediation |
|----|---------|-------------|
| **PERM-B1-01** | Apply B1 to prod + enable private uploads | Ship iOS dual-stack or keep upload flags OFF |
| **PERM-P4-17-01** | Enable typing flag without RLS | Run manual P4-17 SQL as owner |
| **PERM-EXEC-01** | Phase 1 EXECUTE regression on analytics | Read-only privilege audit + iOS smoke |