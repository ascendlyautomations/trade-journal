# Entitlement security Phase 1 — implementation report

**Environment:** Staging `vasclfbyzwlhngbiwiaq` only  
**Production:** Not touched  
**Seeded / customer entitlements:** Not modified  

## Deliverables

| Artifact | Path |
|----------|------|
| Forward migration (applied on staging) | `supabase/migrations/20261213120000_entitlement_security_phase1.sql` |
| Rollback (partial — replay grants from capture) | `supabase/migrations/rollbacks/20261213120000_entitlement_security_phase1_rollback.sql` |
| Pre-migration grant summary | `supabase/staging/artifacts/entitlement-phase1-pre-migration-grants-summary.json` |
| Staging bootstrap fix | `supabase/staging/bootstrap/007_*` (removed blanket EXECUTE), `009_entitlement_phase1_function_execute_allowlist.sql` |
| F4 analysis (no new Free restrictions) | `docs/security/ENTITLEMENT_PHASE1_F4_DASHBOARD_ANALYTICS.md` |
| F9 tests | `lib/server/requireAIFeatureEntitlement.test.ts` |
| Profile insert fix | `lib/ensureProfileForUser.ts` |

## F1 — Creator redemption

**Changes**

- `redeem_creator_access_code`: requires `rate_limit_is_service_role()`; otherwise `42501 FORBIDDEN`.
- `EXECUTE` revoked from `anon` / `authenticated` (service role only).
- `profiles_reject_privileged_self_update`: blocks privileged column changes when `auth.uid()` is not the row owner (service role / `admin_users` still allowed).

**Staging verification (SQL, read-only)**

| Test | Expected | Actual | Status |
|------|----------|--------|--------|
| `authenticated` EXECUTE on `redeem_creator_access_code` | false | false | **Pass** |
| `authenticated` EXECUTE on `enroll_early_access` | false | false | **Pass** |
| Session/feed bootstraps still executable | true | true | **Pass** |

**Not executed (requires disposable JWT + live HTTP)**

| Test | Reason |
|------|--------|
| Direct PostgREST RPC redeem as user A | No disposable signup in this pass |
| BFF `POST /api/creator/redeem` success path | Requires deployed app + test code |

## F2 — RPC EXECUTE allowlist

**Changes**

- Atomic loop: `REVOKE ALL` → `GRANT service_role` → `GRANT authenticated` except denylist → `GRANT anon` for guest allowlist.
- Denylist includes redeem, enroll, admin/demo/AI RPCs, product ingest, shadow compare, deletion workers, `profile_is_pro_user`, internal entitlement helpers.
- `ALTER DEFAULT PRIVILEGES` in `public`: new functions → service role only unless migration grants otherwise.
- Bootstrap `007` no longer runs `GRANT EXECUTE ON ALL FUNCTIONS`; use `009` after 007.

**Pre-migration (capture)**

- Total public functions: **466**
- `authenticated` EXECUTE: **454**

**Post-migration (staging)**

- `authenticated` EXECUTE count: **456** (includes new phase-1 helper functions; denied targets are service-only).
- Privileged RPCs: redeem / enroll / `profile_is_pro_user` → **no** client EXECUTE.

**Not executed**

| Test | Reason |
|------|--------|
| Full iOS smoke on physical device | Manual / QA |
| Every RPC in `wp000e-staging-rpc-inventory.txt` | Partial SQL spot-check only |

## F3 — Profile INSERT

**Changes**

- `profiles_reject_privileged_self_insert` + `profiles_assert_safe_insert_privileged_defaults`.
- Dropped permissive policies `Allow insert`, `Allow insert for signup`.
- `REVOKE INSERT` on billing/privilege columns for `authenticated` / `anon`.
- `ensureProfileForUser`: `is_pro: false`; removed redundant `subscription_status: "inactive"` on insert.

**Why `is_pro: true` was set**

- Git history: commit `a71a86ca` (**FINAL APP SUBMIT**, 2026-09-17) changed insert from `is_pro: false` → `is_pro: true`.
- Likely accidental App Store submit window; bypassed DB default when enforcement treats `is_pro` as Pro via `profile_is_pro_user()`.

**Affected existing accounts (read-only, staging)**

| Metric | Count |
|--------|------:|
| Likely “shell” Pro (`is_pro` + inactive sub + no stripe/creator/EA/apple/launch) | **0** |
| `is_pro` true but `profile_is_pro_user()` false | **5** |
| Total `is_pro` true (staging) | **10** |

Details: `docs/security/ENTITLEMENT_PHASE1_AFFECTED_ACCOUNTS_READONLY.md`

No profile rows were updated.

**Staging verification**

| Test | Expected | Actual | Status |
|------|----------|--------|--------|
| INSERT trigger `profiles_protect_privileged_insert_trigger` present | yes | yes | **Pass** |
| INSERT policies — only owner-scoped names remain | yes | `Allow profile insert`, `Users can insert their own profile` | **Pass** |

**Not executed**

| Test | Reason |
|------|--------|
| Live signup / Google / Apple flows | Requires disposable accounts + OAuth |
| REST insert with `is_pro: true` | Requires user JWT |

## F4 — Analytics

**Action:** Documented only; **no** bootstrap RPC gate added (per approval: preserve Free dashboard, no new Free restrictions).  
See `docs/security/ENTITLEMENT_PHASE1_F4_DASHBOARD_ANALYTICS.md`.

**Staging**

| Test | Expected | Actual | Status |
|------|----------|--------|--------|
| `authenticated` EXECUTE on `rpc_v1_analytics_dashboard_bootstrap_v3` | true | true | **Pass** |

## F9 — AI fail-closed

**Changes**

- `resolveEntitlementEnforcementMode()` → `enforced` | `disabled` | `unavailable`.
- `requireAIFeatureEntitlement`: `unavailable` → **503** `monetization_config_unavailable`.
- `entitlementEnforcementEnabled()` unchanged for non-AI callers (missing row → off).

**Unit tests**

| Test | Status |
|------|--------|
| `requireAIFeatureEntitlement.test.ts` (4 cases) | **Pass** |

**Not executed**

| Test | Reason |
|------|--------|
| Live AI route with broken settings read | Avoided per instruction (mocked tests only) |

## Trading preferences migration (prior work)

**Staging triggers present**

| Trigger | Status |
|---------|--------|
| `trading_preferences_enforce_free_tier` | **Present** |
| `trading_preference_account_overrides_enforce_traxpro` | **Present** |

**Not executed**

| Test | Reason |
|------|--------|
| Free user upsert premium prefs | Requires disposable JWT |
| Pro user full upsert | Requires disposable JWT |

## Enforcement / downgrade matrix

| Scenario | Executed | Result |
|----------|----------|--------|
| Staging `entitlement_enforcement_enabled` | Yes | **true** |
| Enforcement disabled AI pass-through | No (code review) | By design when mode `disabled` |
| Stripe downgrade lag | No | Operational; not Phase 1 |

## Contracts preserved

- Creator redeem BFF + service-role RPC semantics (`ok` / `already` / …).
- Stripe / Apple / early-access / creator grants via service role paths unchanged.
- iOS/web dashboard bootstrap KPI contract unchanged (F4).
- Chart RPC TraxPro assertions unchanged.

## Follow-ups (out of scope)

- Disposable-account HTTP regression suite (`entitlement-phase1-verify.mjs` + CI).
- Full grant capture JSON for one-click rollback (`entitlement-phase1-capture-function-grants.mjs`).
- Production promote via normal migration pipeline when approved.