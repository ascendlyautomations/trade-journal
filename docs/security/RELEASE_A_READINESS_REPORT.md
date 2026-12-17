# Release A readiness report

**Date:** 2026-12-13 (final preflight appended)  
**Isolated branch:** `release/security-a` @ **`3741e12c899fdbb821848f896f86378bbb7a13eb`** (worktree: `/Users/TradeTraxs/Developer/trade-journal-release-a`)  
**Baseline:** `main` @ **`f6ecada81beabd47547b0abdc81b19d8e669313f`** (`origin/main` matches)  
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

## 10. Final production deployment preflight (2026-12-13)

### 10.1 Release isolation verification

| Check | Result |
|-------|--------|
| **Release commit** | `3741e12c899fdbb821848f896f86378bbb7a13eb` (3 commits on `release/security-a` since `main`) |
| **`main` / `origin/main`** | `f6ecada81beabd47547b0abdc81b19d8e669313f` |
| **Vercel production deployment** | Latest Ready prod: `dpl_BGfgcaSdMeTVGq3k9FtYmNgW9h6E` (created **2026-11-30**, alias `tradetraxs-git-main-…`) — **git SHA not exposed via `vercel inspect` CLI** |
| **Deployed baseline (inferred)** | **`f6ecada8`** — matches `origin/main`; operator should confirm **Git commit** on that deployment in Vercel dashboard before cutover |
| **Diff vs deployed baseline** | `git diff f6ecada8..3741e12c` → **71 files**, +8880 / −69 lines (see §2.3–§4); **no** `native-ios/` changes |
| **V2 / monetization UI** | **None** in diff (no `app/components/monetization/*` TraxPro chrome, no V2 canvas CSS) |
| **Private media / P4-17** | **None** in app code; **no** `lib/messaging/privateMedia*`; **no** Release B migrations on branch |
| **Committed secrets / `.env`** | **None** — `.env.local` not tracked; only `.example` env templates in tree |

**Application delta vs `main` (non-doc):** 5 broker integration API routes, 10 `lib/` security modules, `package.json` test scripts, 8 migrations + 7 rollbacks, staging regression scripts.

**Unchanged on Release A (already on `main`):** `app/api/creator/redeem/route.ts` (service-role RPC — critical for Phase 1 cutover).

### 10.2 Database compatibility (production-equivalent, read-only)

| Check | Production (`fobudrkniacatvilbofw`) | Release A dependency |
|-------|-------------------------------------|----------------------|
| `202612*` migrations applied | **None** | All 8 required |
| B1/B2/P4-17 objects | `private_media_objects` **absent**; no `realtime_*_from_topic` | Release A SQL has **zero** references to B1/B2/P4-17 objects (verified grep on `supabase/migrations/202612*.sql`) |
| Prerequisites | `free_plan_limits_enforced`, `rpc_v1_conversation_thread_message_row`, `rooms`/`messages` RLS, `bug-reports` / `email-assets` buckets **present** | Compatible |
| `trading_preferences_enforce_free_tier` | **Not** on prod yet | Migration **#1** adds function + trigger (does not conflict with existing `trading_preferences_*` triggers) |
| Staging DB with B1 | Release A migrations **do not require** B1 at apply time; staging HTTP storage script includes B1 cases — **not** prod gate for Release A |

**Rollback completeness:** Rollback SQL exists for migrations **2–8**. Migration **#1** has **no** dedicated rollback file — reverse via migration body (drop trigger/function) if needed.

**Entitlements:** Migrations do **not** disable `entitlement_enforcement_enabled` or bulk-alter `is_pro` / creator flags. **Release B env flags** absent from Release A web code.

### 10.3 Production recovery (operator confirmation required)

| Mechanism | Documentation |
|-----------|----------------|
| **Supabase org plan** | **Pro** (`tier_pro`) — daily backups and **point-in-time recovery (PITR)** are included per Supabase Pro; **exact retention window and latest backup timestamp** must be confirmed in **Supabase Dashboard → Database → Backups** before apply |
| **Latest backup / PITR** | **Not queried via API in this pass** — treat as **blocker** until operator records timestamp + chosen restore point |
| **DB rollback** | Apply `supabase/migrations/rollbacks/*.sql` **newest → oldest** (8→2); manual undo for #1 if needed; **does not** remove data written under new policies |
| **Web rollback** | Redeploy **previous Vercel production deployment** (`dpl_…` or prior Ready) — **independent** of database; rolling back Vercel **does not** revert SQL |
| **Limitations** | RPC grant revokes and dropped storage policies **persist** after web rollback until SQL rollback; user-generated data created under new rules remains; no automatic entitlement reconciliation |

### 10.4 Coordinated deployment sequence (backward-compatible)

**Maintenance window:** **Not strictly required** if sequencing below is followed; a **short coordinated window (~15–30 min)** is **recommended** so broker Phase 3 and Phase 1 EXECUTE changes never overlap with an old web binary.

| Step | Action | Rationale |
|------|--------|-----------|
| **0** | Record Supabase backup/PITR + Vercel prod git SHA | Recovery baseline |
| **1** | Merge `release/security-a` → `main` (approval) and **push** | Single production line |
| **2** | **Deploy web** to Vercel production (Release A build) | Broker BFF ownership + rate limits + `requireAIFeatureEntitlement` fail-closed **before** Phase 3 table revoke |
| **3** | **Smoke web** on prod URLs: creator redeem BFF (auth required), broker authorize route loads | Ensures service paths live |
| **4** | Apply DB migrations **#1→#8** in order on `fobudrkniacatvilbofw` | Security DDL |
| **5** | **Post-migration smoke** (§10.6) | Gate completion |
| **6** | Monitor 30–60 min | Broker + creator + storage |

**Creator redeem:** Prod web **already** uses `supabaseServiceRole` + `redeem_creator_access_code` on `main`. Phase 1 revokes client RPC — **safe once any** prod build with that BFF is live (satisfied today; redeploy still needed for broker/AI changes).

**Broker:** Phase 3 revokes client table access — **requires** Release A broker routes deployed **before** migration #3.

**iOS App Store binary:** No new binary required; uses existing DM/room RPCs; **private room invites** must use `rpc_v1_trade_room_invite_lookup` (already standard).

**Storage:** B0 removes global `Allow reads`/`Allow uploads`; **uploads** remain via bucket-scoped INSERT policies; legacy public HTTP URLs for DM media unchanged.

**Paid / creator entitlements:** No migration mass-updates; enforcement flag stays **on**.

### 10.5 Go / no-go checklist

| Item | Status |
|------|--------|
| Release commit | **`3741e12c899fdbb821848f896f86378bbb7a13eb`** |
| Ordered migrations | See **§10.7** |
| `entitlement_enforcement_enabled` | Keep **true** (no migration turns off) |
| Release B flags | **N/A** on branch (none shipped) |
| Preservation snapshot | `trade-journal-preservation-20261212-v2` verified |
| Unit tests / build | Passed on worktree (see §5) |
| Vercel prod SHA | **Confirm in dashboard** (CLI inconclusive) |
| Supabase backup/PITR | **Confirm in dashboard** (blocker) |
| Merge / push / migrate / deploy | **Not executed** — awaiting approval |

**Post-deployment smoke (production):**

1. Non-admin: `admin_list_users` → denied  
2. Authenticated client: `redeem_creator_access_code` RPC → denied; **BFF** `/api/creator/redeem` → succeeds with valid test code (optional controlled test)  
3. Broker: client `SELECT` on `broker_integration_connections` → denied; connected user can sync via app  
4. Private room: slug `rooms` SELECT denied; invite RPC returns room for member flow  
5. Storage metadata: no `Allow reads` policy with `true`  
6. iOS/manual: open DM thread + room + invite deep link  

**Rollback triggers:**

- Widespread 42501/403 on core user RPCs (DM, feed bootstrap)  
- Broker sync failure rate spike for connected accounts  
- Creator redeem BFF errors after Phase 1  
- Storage read failures on screenshots/message-audio for owned paths  

**Recommendation:** **GO** for **approved merge + deploy** once operator confirms **§10.3** backups/PITR and **§10.1** Vercel git SHA (expected `f6ecada8` today). **NO-GO** for unmanned production apply until those two confirmations are logged.

### 10.6 Eight ordered migration filenames

1. `20261212000000_trading_preferences_free_tier_enforcement.sql`  
2. `20261213120000_entitlement_security_phase1.sql`  
3. `20261214120000_admin_security_phase2.sql`  
4. `20261214140000_broker_security_phase3.sql`  
5. `20261215120000_messaging_social_security_phase4a.sql`  
6. `20261215130000_messaging_social_phase4a_channel_lobby_split.sql`  
7. `20261216120000_storage_b0_legacy_policy_cleanup.sql`  
8. `20261217120001_messaging_social_p4_11_rooms_select_invite.sql`  

### 10.7 Required production environment settings

| Variable / setting | Requirement |
|------------------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Production project URL (`fobudrkniacatvilbofw`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Production service role (BFF redeem, broker, admin) |
| `entitlement_enforcement_enabled` (DB) | **Remain `true`** — do not run entitlement correction SQL |
| Release B flags (`TRADETRAXS_PRIVATE_*`, `NEXT_PUBLIC_TRADETRAXS_PRIVATE_*`) | **Unset or off** |
| Stripe / OpenAI / broker OAuth | Existing prod values unchanged |

---

## 11. Operator commands (local)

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

```bash
# Full diff vs inferred production deploy:
cd /Users/TradeTraxs/Developer/trade-journal-release-a
git diff f6ecada8..3741e12c --stat
```

---

## 12. App Store iOS compatibility (released binary vs Release A)

**Scope:** `native-ios/TradeTraxs` on **`main` / `f6ecada8`** (store lineage), **not** `feature/ios-modernization`. Traced against all **8** Release A migrations. No new iOS build required for core flows.

**Web-before-DB deploy:** Release A web adds broker BFF rate limits using existing **`rate_limit_counters`** (present on prod). **No new DB objects** required for that web slice. Creator redeem BFF + broker HTTP paths already match what store iOS calls. **Deploying web before migrations does not introduce missing-RPC failures** for the App Store client; worst case is stricter broker rate limits on new web. **Do not** apply Phase 1 redeem revoke or Phase 3 broker table revoke **before** prod is serving a build with `/api/creator/redeem` and Tradovate BFF routes (current `main` already does).

| Area | Migrations touched | iOS client path (store) | Verdict |
|------|-------------------|-------------------------|---------|
| Auth & profile | #1, #2 (indirect) | Supabase Auth + `profiles` UPDATE/SELECT (not client `redeem` RPC) | **Static ✓** — Phase 1 tightens INSERT; iOS updates own row |
| Subscription (StoreKit) | #1 | BFF `/api/apple/subscription/*`, monetization config | **Static ✓** — not on Phase 1 denylist core |
| Creator code redeem | #1 | BFF **`POST /api/creator/redeem`** only (`AppleSubscriptionSyncClient`) | **Static ✓** / **Staging tested** (entitlement regression) |
| Broker connect/sync/import | #3 | **BFF only** (`DefaultBrokerIntegrationRepository` → `/api/integrations/tradovate/*`, `broker/import/run`) | **Static ✓** / **Staging tested** (broker regression) |
| DM images | #7 B0 | Direct Storage **`screenshots`** upload + public URL (`OptimisticOutboundImageSendSupport`) | **Static ✓** — B0 drops global `true` policies; **`screenshots_storage_*`** + public bucket unchanged |
| DM voice | #7 B0 | Storage **`message-audio`** upload + public URL; no private-media columns | **Static ✓** — B0 adds folder-scoped SELECT; bucket stays `public` |
| Trade screenshots | #7 B0 | **`screenshots`** journal upload (`AddTradeViewModel`) | **Static ✓** (same as DM images) |
| Private room invites | #8 P4-11 | **`rpc_v1_trade_room_invite_lookup`** (`DefaultRoomRepository`) | **Static ✓** / **Staging tested** (p4_11 invite + deny slug SELECT) |
| Room messages | #4, #5 | `rpc_v1_room_bootstrap` + `room_messages` realtime; room images use **screenshots** | **Static ✓** / **Staging tested** (4A messaging) |
| Livestream / LiveKit | — | **HTTP `/api/livekit/*`** + LiveKit SDK (not Release A SQL) | **Static ✓** — out of scope for 8 migrations |
| Dashboard & analytics RPCs | #1 EXECUTE sweep | `BackendV2Versioning` RPCs (`dashboard_bootstrap`, `analytics_*`, `profile_*`, etc.) | **Static ✓** with **risk**: staging needed traxpro EXECUTE fix post–Phase 1 — **unverified on prod until apply + smoke** |
| Trading rules prefs | #1 | Direct `trading_preferences` upsert (`DefaultTradingPreferencesRepository`) | **Static ✓** — migration adds free-tier trigger when enforcement on (already **true** on prod) |

**Legend:** **Static ✓** = code trace + migration semantics; **Staging tested** = HTTP/RPC regression on `vasclfbyzwlhngbiwiaq` (Release A scripts, Dec 2026 readiness pass); **Unverified** = no physical App Store binary run in this pass.

**Not broken by revoked grants (store binary):**

- **`redeem_creator_access_code`** direct RPC — iOS does **not** call it.  
- **`broker_integration_connections`** table — iOS does **not** read it.  
- **`admin_list_users`** — not used on iOS.  
- **P4-11** `rooms` slug SELECT — iOS uses **invite RPC**, not enumeration.  
- **B1/B2/P4-17** — not in Release A; iOS has no `private_media_*` dependency.

**Residual risks (monitor after deploy):**

- **4A** stricter `rpc_v1_conversation_thread_message_row` / bootstrap may return empty for non-participants (intended).  
- **Phase 1** global EXECUTE reconciliation — watch dashboard/analytics bootstrap on **physical iOS** once prod migrations land.  
- **Migration #1** may reject Free-tier premium trading-pref fields (expected with enforcement on).
