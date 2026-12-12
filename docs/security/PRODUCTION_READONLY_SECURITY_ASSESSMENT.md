# Production read-only security assessment

**Executed:** 2026-12-12 (UTC-5)  
**Authorization:** User-approved SELECT-only assessment per `PRODUCTION_RELEASE_PREPARATION.md` §3.  
**No mutations:** No migrations, configuration changes, RPC invocations with side effects, or content/credential retrieval.

---

## 1. Verified project identity

| Check | Production | Staging |
|--------|------------|---------|
| **Project ref** | `fobudrkniacatvilbofw` | `vasclfbyzwlhngbiwiaq` |
| **API verification** | `get_project(id=fobudrkniacatvilbofw)` → name **TradeTraxs**, region `us-east-2`, status **ACTIVE_HEALTHY**, host `db.fobudrkniacatvilbofw.supabase.co` | `execute_sql` preflight `ref_check = vasclfbyzwlhngbiwiaq` ✓ |
| **MCP `get_project` staging** | — | NotFound (SQL still targets correct ref) |

All production queries in this report used **`project_id: fobudrkniacatvilbofw`** only.

---

## 2. Migration history & schema differences (staging vs production)

### 2.1 `supabase_migrations.schema_migrations`

| Environment | `202612*` migrations |
|-------------|----------------------|
| **Production** | **None** (empty query for `version like '202612%'`) |
| **Staging** | **20** applied (timestamps differ from repo filenames; content aligned with Release A/B program) |

**Production latest security-relevant lineage (sample):** ends at `20261128002903_profile_insights_engagement_schema_audit`; no `entitlement_security_phase1`, `admin_security_phase2`, `broker_security_phase3`, `messaging_social_security_phase4a`, `storage_b0`, or `p4_11` entries.

### 2.2 Objects present on staging only (production = absent)

| Object | Production | Staging |
|--------|------------|---------|
| `private_media_objects` | absent | present (B1) |
| `messages.private_media_*` columns | absent | present |
| `rpc_v1_dm_message_row` | absent | present (4A family) |
| `is_conversation_participant_secure` | absent | present |
| `entitlement_phase1_function_authenticated_denied` | absent | present (post–Phase 1) |
| `realtime_*_from_topic` helpers | absent | present |
| B2 audit / service RPCs | absent | present |
| `broker_integration_sync_runs` | absent (table) | (not re-checked; Phase 3 path is connections) |

### 2.3 Policy / grant deltas (high signal)

| Control | Production | Staging (remediated) |
|---------|------------|----------------------|
| `rooms_select_invite` | Slug-based private room visibility **without membership** | `owner OR is_active_room_member` |
| Storage `objects` policies with `true` | **3** (`Allow reads`, `Allow uploads`, `Public can view avatars`) | **0** open globals (B0) |
| `redeem_creator_access_code` EXECUTE | `anon`, `authenticated`, `service_role` | `service_role` only |
| `admin_list_users` EXECUTE | `anon`, `authenticated`, … | `authenticated`, `service_role` (no `anon`) |
| `broker_integration_connections` table privs | full `SELECT`…`DELETE` for `anon`/`authenticated` | revoked (Phase 3) |
| `realtime.messages` RLS policies | **0** | P4-17 broadcast policies **not** verified this pass (manual step may be pending) |

---

## 3. Production vulnerability matrix

**Legend:** **Confirmed vulnerable** = exploitable class verified from metadata/grants/policy qual. **Potential exposure** = architectural risk without proof of exploitation. **No incident evidence** was collected in this assessment.

| ID | Area | Production status | Severity (release) | Notes |
|----|------|-------------------|----------------------|-------|
| **P1-EXEC** | Phase 1 — `redeem_creator_access_code` callable by clients | **Confirmed vulnerable** | Critical | `EXECUTE` granted to `anon` + `authenticated`; should be **service_role** + BFF only after Phase 1. |
| **P1-PROF** | Phase 1 — permissive `profiles` INSERT policies | **Confirmed vulnerable** | High | Policies `Allow insert` / `Allow insert for signup` with `with_check = true` still present; Phase 1 drops these + trigger/column guards. |
| **P1-ENF** | `entitlement_enforcement_enabled` | **Already remediated** (setting) | — | `true` on prod; **does not** fix RPC/table issues. |
| **P2-ADMIN-RPC** | `admin_list_users` EXECUTE to `anon` | **Partially remediated** | Medium | Function returns PII-shaped columns (incl. `email` per `pg_get_function_result`); in-function admin gate assumed (not invoked). `anon` grant is unnecessary surface; Phase 1 loop removes `anon` on apply. |
| **P2-ADMIN-DEMO** | `rpc_v1_admin_demo` | **Partially remediated** | Low–Med | `authenticated` EXECUTE only (no `anon`); Phase 2 documents intentional pattern with in-function gate. |
| **P3-BROKER-TBL** | `broker_integration_connections` table grants | **Confirmed vulnerable** | Critical | `anon`/`authenticated` hold full table privileges; RLS has **no owner SELECT** policy (only `guest_readonly_no_broker_connections_select`). Grants + policy drift = credential exposure risk. **11** users with `connected` integrations. |
| **P3-BROKER-RPC** | `rpc_v1_broker_integration_status` | **Potential exposure** | Medium | `anon` + `authenticated` EXECUTE; Phase 3 migration revokes **table** access; review RPC body on apply (metadata-only here). |
| **P4A-DM-RPC** | DM thread RPC hardening | **Partially remediated** | Medium | Prod: `rpc_v1_conversation_thread_message_row` (+ `anon` EXECUTE). Staging: 4A family + `is_conversation_participant_secure`; no `rpc_v1_dm_message_row` on prod. |
| **P4A-RLS** | `messages` / lobby split | **Partially remediated** | Medium | Table RLS uses `is_conversation_participant`; `messages_select_own` still present — 4A channel/lobby split not applied. |
| **P4-11** | Private room enumeration (`rooms_select_invite`) | **Confirmed vulnerable** | High | Qual allows SELECT on private community rooms by **slug** without membership. **4** such rooms on prod. |
| **B0-STOR** | Global storage `Allow reads` / `Allow uploads` (`true`) | **Confirmed vulnerable** | Critical | **3** open policies; enables cross-bucket read/upload if object name known/guessed. `message-audio` bucket `public = true` with no participant-scoped SELECT on prod. |
| **B0-BUCK** | Bucket visibility | **Partially remediated** | Medium | `screenshots`, `message-audio` public; `dm-attachments` / `room-attachments` buckets **not** present (Release B). |
| **P4-17** | `realtime.messages` RLS | **Not applicable** (Release B) | Low (current) | RLS **enabled**, **0** policies; project-level “Allow public access” **unable to verify** via SQL (dashboard). Broadcast typing eavesdrop = **potential exposure** until Release B; **do not disable public access** per current decision. |
| **B1/B2** | Private media infra / migration | **Not applicable** | — | No `private_media_objects`; legacy public URLs remain expected. |
| **INCIDENT** | Exploitation evidence | **Not assessed** | — | Existence of a flaw ≠ proof of abuse; no audit-log forensics run. |

---

## 4. Aggregate impact counts (production)

| Metric | Count | Interpretation |
|--------|------:|----------------|
| Total profiles | **80** | User population ceiling for account-level issues |
| `is_pro = true` profiles | **44** | Entitlement-sensitive accounts |
| `admin_users` rows | **2** | Admin directory RPC exposure relevant if gate bypassed |
| Private community rooms (slug, `is_private`) | **4** | **P4-11** enumeration surface |
| Broker connections `connected` | **12** rows / **11** distinct users | **P3** credential governance |
| `creator_access_codes` rows | **18** | Table: RLS on, **no policies** (default deny); risk mainly via **redeem RPC** |
| DM messages with public `image_url` | **19** | Legacy public media (Release B migration scope; **not** a vuln count) |
| DM messages with public `audio_url` | **16** | Same |
| Room messages with public `image_url` | **3** | Same |
| Storage wide-open policies | **3** | **B0** — affects all buckets/objects reachable under `true` qual |
| Legacy private media registry | **0** | B1 not on prod |

**Potentially affected by confirmed issues (upper bound, not exploit count):**

- **P4-11:** Any authenticated (or policy-eligible) caller who can guess/obtain a private room slug — up to **4** rooms’ metadata exposed via `rooms` SELECT (messages still gated by room membership RLS).
- **B0 storage:** Theoretically all objects under storage RLS where `Allow reads`/`Allow uploads` apply — **platform-wide** class; enumerate **not** attempted.
- **P1 redeem:** Any caller holding a valid creator code could redeem via direct RPC — up to **18** codes in table (usage state not inspected).
- **P3 broker:** **11** accounts with live broker links if table/RPC path ever exposes ciphertext or tokens.

---

## 5. Release A reconciliation

### 5.1 Migrations required on production (full Release A)

All **`202612*` repo migrations through Release A** are **necessary** on prod (none applied today). Recommended apply order matches `FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md` §C, with production-specific notes:

| Order | Migration file | Necessary? | Prod conflict / note |
|------:|----------------|------------|----------------------|
| 0 | `20261212000000_trading_preferences_free_tier_enforcement.sql` | **Verify** | Not in prod `202612*` history; apply if free-tier enforcement delta not already in older prod migrations. |
| 1 | `20261213120000_entitlement_security_phase1.sql` | **Yes** | Large function EXECUTE sweep; post-apply validate `traxpro` / analytics EXECUTE (staging used `entitlement_phase1_traxpro_assert_execute_fix` — **promote if prod breaks**). |
| 2 | `20261214120000_admin_security_phase2.sql` | **Yes** | Adjusts denylist + demo RPC grants + `admin_users` DML revoke. |
| 3 | `20261214140000_broker_security_phase3.sql` | **Yes** | **Required** for table grant revocation on **11** broker users. |
| 4 | `20261215120000_messaging_social_security_phase4a.sql` | **Yes** | Replaces/extends DM RPC participation checks. |
| 5 | `20261215130000_messaging_social_phase4a_channel_lobby_split.sql` | **Yes** | Tightens `messages_select_own` / lobby separation. |
| 6 | `20261216120000_storage_b0_legacy_policy_cleanup.sql` | **Yes** | Removes **3** global `true` policies; adds scoped `message_audio_storage_select_own`. |
| 7 | `20261217120000_messaging_social_p4_11_17.sql` (P4-11 section only for Release A) | **Yes** | **P4-17** portion = Release B (manual); helpers optional in A. |

**Exclude from Release A:** `161300+` B1, `171300` B2, P4-17 manual + public Realtime disable.

### 5.2 Staging corrections to promote (not separate prod migrations)

| Artifact | Promote to prod? |
|----------|------------------|
| `supabase/staging/bootstrap/009_entitlement_phase1_function_execute_allowlist.sql` | **After Phase 1 only if** analytics/traxpro EXECUTE regressions appear (staging already needed traxpro fix migration). |
| `supabase/staging/bootstrap/003_wp000c_storage_policies.sql` | **No** — full replace; use **B0 migration** instead. |
| `supabase/staging/corrections/*` | **Case-by-case** — none substitute for Release A files without diff review. |
| MCP-only staging names (`p4_11_rooms_select_invite_staging`, etc.) | **Normalize** to repo filenames in prod `schema_migrations` via standard `apply_migration` / CLI. |

### 5.3 Coordinated deployment (Release A)

| Change | Coordinated? |
|--------|----------------|
| Phase 1 `redeem_creator_access_code` → service_role | **Yes — web** must serve redeem via `app/api/creator/redeem/route.ts` (already uses service client). Deploy **web before or with** migration. |
| Phase 1 profile INSERT cleanup | **Web optional** — mostly DB; signup flows should use `auth.uid() = id` policies. |
| Phase 3 broker | **Yes — web/BFF** broker routes must not rely on client table SELECT (verify prod paths use service role). |
| B0 storage | **Low coordination** — ensure apps use bucket-scoped URLs; test DM/room audio/image reads after `Allow reads` drop. |
| P4-11 rooms | **Low coordination** — iOS already uses `rpc_v1_trade_room_invite_lookup` for invites; **4** private rooms benefit immediately. |
| 4A messaging RPC | **Medium** — released iOS uses `rpc_v1_conversation_thread_message_row`; 4A **tightens** same family (backward-compatible if signatures unchanged — **verify** signature diff before prod). |

### 5.4 Released iOS compatibility (Release A)

| Item | Compatibility |
|------|----------------|
| P4-11 | **Compatible** — invite flow should use invite RPC, not broad `rooms` SELECT. |
| 4A DM RPC | **Likely compatible** — same RPC name on prod today; 4A is stricter authorization inside function. |
| B0 | **Test** — public URLs for legacy DM audio/images (**19+16** rows) may still work via `screenshots`/`message-audio` bucket policies; global `Allow reads` removal should not break bucket-scoped SELECT. |
| Phase 1 redeem | **Compatible** if iOS uses server/BFF for creator redeem (not direct RPC). |
| Broker Phase 3 | **Compatible** if iOS only uses integration APIs (service-mediated). |

### 5.5 Emergency hotfix vs full Release A

**Recommendation:** Proceed with **full Release A** in a single maintenance window if operations capacity allows — prod has **zero** `202612*` migrations; piecemeal SQL without Phase 1 EXECUTE sweep leaves redeem/broker/storage gaps.

**Optional precedent hotfix (only if Release A is delayed > few days):** minimal SQL **plus** required web deploy:

1. **P4-11** — replace `rooms_select_invite` qual only (**4 rooms**; iOS-safe).  
2. **P3** — `broker_security_phase3.sql` revoke block only (**11** broker accounts).  
3. **B0** — drop `Allow reads` / `Allow uploads` only (highest storage risk).

**Do not** hotfix-only `redeem_creator_access_code` revoke without deploying creator redeem BFF — would break legitimate redemption.

Release B decisions (user-confirmed): no global Realtime disable; presence policies + staging tests first; B2 impersonation refactor; upload flags off; no historical media migration — **must not block Release A**.

---

## 6. Git isolation & preservation plan (no writes performed)

### 6.1 Problem statement

- **`staging` branch:** **46 commits** ahead of **`main`** (`f6ecada` → `1a8dee28`) — RC-003 unified web/native work, **not** security-isolated.  
- **Working tree:** ~**229** dirty paths; **12** untracked `202612*.sql` migrations; security web code largely **uncommitted**.  
- Branching from `staging` and “selective commit” **does not** exclude the 46 commits — merges would drag RC work into Release A.

### 6.2 Preservation strategy (before any branch switch)

1. **Freeze snapshot (user):**  
   - `git branch staging-preservation-$(date +%Y%m%d) staging` (records tip **with** later uncommitted work only if committed or use bundle).  
   - Prefer: `git bundle create ../trade-journal-staging-$(date +%Y%m%d).bundle staging` **or** duplicate workspace directory copy.  
2. **Never move** `staging` tip until preservation ref exists.  
3. **iOS modernization:** preserve `feature/ios-modernization` as-is; do not reset.

### 6.3 Clean Release A branch strategy (from `main` baseline)

1. `git worktree add ../trade-journal-release-a main` (or fresh clone at `main`).  
2. Copy **only** Release A paths from current workspace (not merge `staging` branch):  
   - `supabase/migrations/20261212000000` … `20261217120000` (stop before B1/B2 for DB commit slice)  
   - `supabase/migrations/rollbacks/` (Release A files)  
   - Web/API: entitlement, admin delete, broker ownership, messaging guarded paths, creator redeem route (already on `main` — **diff** for security edits)  
   - Tests: `*contract.test.ts`, `supabase/staging/scripts/*-security-regression.mjs`  
   - `docs/security/` reports + this assessment  
3. **Do not** copy: `supabase/staging/.env.local`, `supabase/staging/artifacts/`, unrelated V2 CSS/monetization unless required for security routes to build.  
4. Cherry-pick **from `staging` commits** only if a specific security fix is already committed there — use `git log main..staging -- <path>` to identify; default assumption: security SQL is **untracked** → **copy files**, not cherry-pick RC commits.

### 6.4 Mixed-purpose files (selective port required)

| File | Release A needs | Release B / RC noise |
|------|-----------------|----------------------|
| `app/community/page.tsx` | 4A/security hooks only | Private room media uploads, V2 UI |
| `app/(app)/messages/[id]/page.tsx` | mark-read / typing flag wiring optional in A | Private media, P4-17 typing |
| `lib/UserProfileProvider.tsx` | Cache teardown if part of security fixes | Profile V2 |
| `lib/database.types.ts` | Regenerate from prod **after** migrations or hand-pick types | Large drift from staging |
| `native-ios/**` | **None** for Release A | Keep on preservation branches only |

Use `git diff main -- <file>` and split hunks manually or via patch files stored outside git until Release A merges.

---

## 7. Deployment & rollback dependencies

### 7.1 Release A deploy sequence

1. Read-only assessment sign-off (this document).  
2. Apply migrations **1→7** (§5.1) on `fobudrkniacatvilbofw` via Supabase CLI/MCP `apply_migration` in order.  
3. Deploy **web** (creator redeem, broker, admin, entitlement BFF) in same window.  
4. Run prod smoke: **non-destructive** RPC auth tests (admin denied for non-admin), broker client SELECT denied, private room slug SELECT denied, storage regression script against prod read-only mode if available.  
5. Monitor broker sync + DM + room invites for **11** broker / **4** private rooms.

### 7.2 Rollback

| Layer | Dependency |
|-------|------------|
| SQL | `supabase/migrations/rollbacks/` **reverse order** per applied file |
| Web | Redeploy previous `main` build if RPC revoke breaks clients |
| B0 rollback | Restores legacy `true` policies — **avoid** unless outage; prefer forward fix |

Release B rollback remains **flag-off** + no B1 rollback if no private refs created.

---

## 8. Remaining approval requirements

| # | Decision | Owner |
|---|----------|-------|
| 1 | **Release A window** — apply all §5.1 migrations + web deploy | Product/ops |
| 2 | **Hotfix vs full A** — accept optional P4-11+P3+B0-only if delaying full A | Security |
| 3 | **Post–Phase 1 EXECUTE** — run traxpro/analytics smoke; apply staging traxpro fix if needed | Engineering |
| 4 | **Production migration registry** — use repo timestamps vs staging MCP names | Engineering |
| 5 | **Release B** — P4-17 + presence policies + staging compatibility (no public disable yet) | Per prior directive |
| 6 | **B2** — author impersonation RPC refactor before any prod batch | Per prior directive |
| 7 | **Git preservation** — user executes bundle/worktree steps before branch operations | User |
| 8 | **Incident response** — separate approval if audit-log review for exploitation is desired | Security |

---

## 9. Assessment method notes

- Queries: `information_schema.role_routine_grants`, `pg_policies`, `storage.buckets`, aggregate `COUNT(*)` on `messages` / `room_messages` / `rooms` / `broker_integration_connections` / `profiles`.  
- **Not executed:** `SELECT` of message bodies, broker `credentials_ciphertext`, signed URLs, or `admin_list_users` / `redeem_*` RPC calls.  
- **Staging comparison:** MCP SQL on `vasclfbyzwlhngbiwiaq` for migration list and `rooms_select_invite` qual only.

**Related:** [`PRODUCTION_RELEASE_PREPARATION.md`](PRODUCTION_RELEASE_PREPARATION.md), [`FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md`](FINAL_STAGING_PRODUCTION_RELEASE_MANIFEST.md).