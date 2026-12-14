# Release A readiness report

**Date:** 2026-12-12  
**Isolated branch:** `release/security-a` @ `7dadd4c8` (worktree: `/Users/TradeTraxs/Developer/trade-journal-release-a`)  
**Baseline:** `main` @ `f6ecada8` (production line)  
**Staging reference (regression target):** `vasclfbyzwlhngbiwiaq` — HTTP regressions only; **no** schema changes or media migration in this validation pass.

---

## 1. Preservation & backup verification

### 1.1 Recorded branch heads (before isolation)

| Ref | SHA |
|-----|-----|
| `main` | `f6ecada81beabd47547b0abdc81b19d8e669313f` |
| `staging` | `1a8dee280107d12c1646dac7f257d853ecd9b4be` |
| `feature/ios-modernization` | `1a8dee28` (same tip as `staging` at preservation time) |
| `staging-preservation-20261212` | → `staging` tip (annotated ref) |
| `ios-modernization-preservation-20261212` | → `feature/ios-modernization` tip |

**Working tree:** `229` paths in `git status --porcelain` on `staging` (unchanged in primary workspace).

### 1.2 Full-tree snapshot (uncommitted + untracked)

| Artifact | Location | Notes |
|----------|----------|--------|
| **Primary snapshot (verified)** | `/Users/TradeTraxs/Developer/trade-journal-preservation-20261212-v2/` | ~**1.1 GiB**; excludes `node_modules`, `.next`, `native-ios/.derivedData*`, `supabase/staging/artifacts/` |
| **Restore check** | Byte compare | `20261213120000_entitlement_security_phase1.sql` and `app/community/page.tsx` **match** source |
| **Patch export** | `staging-working-tree.patch` + `git-status-porcelain.txt` | Restores tracked diffs via `git apply` if needed |
| **Partial attempt** | `trade-journal-preservation-20261212/` | Earlier rsync **failed** (disk / derivedData); **do not delete** without operator review — may hold partial tree |

**Secrets:** `supabase/staging/.env.local` may exist in snapshot **locally only** — **not** committed to `release/security-a`. Do not publish snapshots externally.

### 1.3 iOS modernization

Preserved via same snapshot + branch refs; **no** changes made on `feature/ios-modernization`.

---

## 2. Isolated Release A branch

### 2.1 Strategy

- **`git worktree add -b release/security-a ../trade-journal-release-a main`** — no merge of 46 `staging` commits.
- Scoped files copied or authored from security work; **mixed UI** (`community/page.tsx`, `messages/[id]/page.tsx`) **left at `main`** (DB + BFF carry Release A).
- Staging-only guards (`guardStagingExternalRoute`, `readStagingSafeIntegrationEnv`) **stripped** from broker OAuth routes; admin delete remains **`main`** Stripe env check.

### 2.2 Commits on `release/security-a`

1. `c14a26c1` — Release A migrations + web hardening + tests/docs  
2. `7dadd4c8` — Remove accidental `lib/server/tradovateManualImportHold.ts` duplicate  

### 2.3 Included migrations (apply order)

| # | File |
|---|------|
| 1 | `20261212000000_trading_preferences_free_tier_enforcement.sql` |
| 2 | `20261213120000_entitlement_security_phase1.sql` |
| 3 | `20261214120000_admin_security_phase2.sql` |
| 4 | `20261214140000_broker_security_phase3.sql` |
| 5 | `20261215120000_messaging_social_security_phase4a.sql` |
| 6 | `20261215130000_messaging_social_phase4a_channel_lobby_split.sql` |
| 7 | `20261216120000_storage_b0_legacy_policy_cleanup.sql` |
| 8 | `20261217120001_messaging_social_p4_11_rooms_select_invite.sql` (**P4-11 only**) |

**Excluded (Release B):** `20261216130000`–`20261217130000`, combined `20261217120000` (P4-17), manual P4-17 SQL, B2 scripts, private-media web layer, P4-17 typing client code.

### 2.4 Rollbacks present

Matching rollbacks under `supabase/migrations/rollbacks/` for each included migration **except** `20261212000000` (no rollback file in repo — document manual reverse from migration body if needed).

---

## 3. Migration reconciliation vs production (`fobudrkniacatvilbofw`)

| Check | Result |
|-------|--------|
| Prod `202612*` migrations | **None** — full stack **required** |
| `entitlement_enforcement_enabled` | **true** today — migrations **do not** turn enforcement off; Phase 1 **does not** bulk-change `is_pro` |
| Legitimate subscriptions / creator entitlements | Migrations revoke **client** redeem RPC and tighten INSERT guards — **no** mass entitlement revocation SQL; **4** creator-flagged profiles, **44** pro profiles (counts only) |
| `20261212000000` trading preferences | Prod already has **Nov 2026** `trading_preference_*` migrations — **diff before apply**; may be partially redundant but included for parity with staged program |
| iOS Store ~1.1 | Uses `rpc_v1_conversation_thread_message_row` + invite RPC — **4A tightens** same RPC family; P4-11 **narrows** `rooms` SELECT — compatible if invite path uses `rpc_v1_trade_room_invite_lookup` |
| DB + web coordination | **Required** for Phase 1 redeem (service_role + `app/api/creator/redeem`), broker BFF ownership/rate limits, AI entitlement fail-closed |

**Post-Phase 1 risk:** Global function EXECUTE sweep — staging needed `entitlement_phase1_traxpro_assert_execute_fix`; keep rollback grants script and analytics smoke **ready** (bootstrap `009_entitlement_phase1_function_execute_allowlist.sql` is **staging-oriented** — evaluate after prod apply only if needed).

---

## 4. Changed-file inventory (`main`…`release/security-a`)

**71 paths** (see `git diff --name-only main` on worktree). Summary:

- **8** SQL migrations + **7** rollback SQL files  
- **6** broker API routes + integration hold/mapping libs  
- **5** server libs (`guardedMarkRead`, `requireAIFeatureEntitlement`, `monetizationConfig`, `durableUserRateLimit`, `brokerApiRateLimit`)  
- **6** contract/unit test modules + **5** staging regression scripts  
- **docs/security/** (includes prior production assessment + this report)  
- **`package.json`** — Release A npm scripts only  

**Explicitly excluded from branch:** V2/monetization UI, private media components, `native-ios` changes, B1/B2 migrations.

---

## 5. Test results (isolated worktree)

| Suite | Result | Notes |
|-------|--------|--------|
| `npx tsc --noEmit` | **PASS** | After removing staging-only imports |
| `npm run build` | **PASS** | Requires env (staging `.env.local` + Stripe/OpenAI placeholders for CI-like build) |
| `npm run test:release-a-units` | **PASS** | 15 tests (entitlement, admin, broker, 4A, B0) |
| Entitlement regression (staging DB) | **39 pass**, 1 skip | Skip: Apple JWS optional |
| Broker regression | **6 pass**, 3 skip | Optional allowlist/rate-limit skips |
| Messaging 4A regression | **14 pass**, 1 skip | Guest showcase skip |
| Storage regression | **13 pass** | Staging DB **includes B1** — B1 cases validate staging; **prod Release A applies B0 only** (re-run B0 subset post-prod) |

**Dependency check:** No imports from excluded `privateMedia*` or B1 RPCs in Release A app code on this branch.

**iOS:** No automated Store binary run; contract tests assert 4A SQL matches `rpc_v1_conversation_thread_message_row` / room bootstrap patterns used by native clients.

---

## 6. Limited production audit metadata (read-only)

| Finding area | Audit data available | Result |
|--------------|---------------------|--------|
| Unauthorized entitlement changes | No dedicated `security_events` / `rpc_call_audit` tables | **Unable to verify** exploitation |
| Creator redeem abuse | **4** `creator_access` / code profiles; redeem RPC still client-callable today | **Vulnerability exists**; no usage log reviewed |
| Admin RPC abuse | `admin_recent_audit` RPC exists; no row-level export run | **Unable to verify** historical abuse |
| Broker access | **12** connections / **11** users; table grants wide on prod | **Exposure class confirmed**; no ciphertext access |
| Storage | **3** global `true` policies | **Exposure class confirmed** |
| Private rooms | **4** private slug rooms | Enumeration **possible** until P4-11 |

**Logging limitations:** Product/analytics tables not queried for PII; Supabase log retention not inspected. **Absence of evidence is not proof of non-exploitation.**

---

## 7. Proposed production deployment sequence

### 7.1 Prerequisites

1. Operator backup: Supabase **point-in-time** + confirm `trade-journal-preservation-20261212-v2` intact.  
2. Merge **`release/security-a` → `main`** only after approval (**not done**).  
3. Deploy web build **to same window** as migrations.  
4. Keep `entitlement_enforcement_enabled = true`; **do not** run entitlement correction SQL.

### 7.2 Database (maintenance optional, ~minutes)

Apply in order §2.3 via Supabase migration pipeline / CLI.  
Monitor: first signup, creator redeem, broker sync, DM thread open, private room invite link, DM image/audio load from legacy public URLs.

**Rollback trigger:** widespread 42501 on core RPCs, broker sync total failure, or storage read outage → reverse migrations via rollback files **newest-first**, redeploy previous web.

### 7.3 Web

1. Deploy API routes (creator redeem, broker, AI entitlement, guarded mark-read).  
2. No feature flags required for Release A.  
3. **Avoid gap:** deploy web **before or simultaneously** with Phase 1 redeem revoke.

### 7.4 Post-deploy smoke (production)

- Non-admin → `admin_list_users` denied  
- Client → `redeem_creator_access_code` denied  
- Authenticated → broker table SELECT denied  
- Private room slug → direct `rooms` SELECT denied; invite RPC works  
- Storage: no policy named `Allow reads` with `true`  
- iOS smoke: DM receipt, room message, broker status (if used)

### 7.5 Monitoring

- Spike in 403/42501 on messaging/broker routes  
- Creator support tickets for redeem  
- Broker reconnect failures (11 accounts)

### 7.6 Critical hotfix (if full Release A blocked)

**Not recommended** as substitute — deploy **full Release A** when possible. Minimal SQL-only subset: P4-11 + Phase 3 revoke + B0 drops — still coordinate redeem revoke with web.

---

## 8. Compatibility & risks

| Risk | Mitigation |
|------|------------|
| Phase 1 EXECUTE sweep breaks analytics/traxpro | Staging traxpro fix playbook; `test:entitlement-phase1-rollback-grants` |
| B0 removes global storage read | Bucket-scoped policies remain; smoke legacy DM media (**19+16** public URLs) |
| 4A stricter DM RPC | iOS uses same RPC name on prod today |
| Trading prefs migration duplicate | Pre-apply diff vs prod `trading_preference_*` |
| Staging regression B1 cases | Not applicable to prod until Release B |

---

## 9. Remaining approvals

- [ ] Merge `release/security-a` into `main`  
- [ ] Push to remote / production deploy window  
- [ ] Supabase migration apply on `fobudrkniacatvilbofw`  
- [ ] Confirm `20261212000000` necessity on prod  
- [ ] Post-apply prod smoke + optional B0-only storage script subset  
- [ ] No push/production deploy performed in this readiness pass  

---

## 10. Operator commands (local)

```bash
# Preservation already at:
# /Users/TradeTraxs/Developer/trade-journal-preservation-20261212-v2

# Isolated worktree:
cd /Users/TradeTraxs/Developer/trade-journal-release-a
git log main..HEAD --oneline
npm run test:release-a-units
# Staging HTTP regressions (requires supabase/staging/.env.local, not committed):
npm run test:release-a-regression
```

Primary `staging` workspace **unchanged** (229 dirty paths preserved).