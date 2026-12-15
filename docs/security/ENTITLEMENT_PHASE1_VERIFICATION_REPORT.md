# Entitlement Phase 1 — verification report (staging)

**Project:** `vasclfbyzwlhngbiwiaq` (staging only)  
**Run ID:** `4c4d5312` (2026-12-12T04:58:58Z)  
**Machine report:** `supabase/staging/artifacts/entitlement-phase1-regression-4c4d5312.json`  
**Rollback grant verify:** `entitlement-phase1-verify-rollback-grants.mjs` — **4/4 pass**

## How to re-run

```bash
node supabase/staging/scripts/entitlement-phase1-security-regression.mjs
node supabase/staging/scripts/entitlement-phase1-verify-rollback-grants.mjs
```

Requires `supabase/staging/.env.local` (URL, anon key, service role key). Disposable auth users are created and deleted each run (`entitlement-regression+<run>+@staging.tradetraxs.invalid`).

## Summary

| Status | Count |
|--------|------:|
| **Pass** | 28 |
| **Fail** | 0 |
| **Not executed** | 3 |

## Verification finding (grant fix during suite hardening)

Initial regression exposed **`rpc_v1_analytics_dashboard_aggregate_charts_v3` returning `permission denied`** because `traxpro_assert_feature_access` was on the Phase 1 authenticated denylist. INVOKER chart RPCs call that function; callers need EXECUTE.

**Staging fix applied:** migration `entitlement_phase1_traxpro_assert_execute_fix` + repo migration `20261213120000` denylist updated to **keep** `traxpro_assert_feature_access` granted to `authenticated`.

## Account configurations exercised

| Persona | Setup |
|---------|--------|
| Free A / B | Auth user + signup profile shell (`is_pro: false`) |
| Pro | Service-role `subscription_status: active`, resolver verified |
| Downgraded Pro | `subscription_status: canceled`, `is_pro: false`, resolver false |
| Unauthenticated | Anon key, no JWT |
| Redeem target | Dedicated disposable user + service-role redeem |

## Results matrix

| ID | Expected | Actual | Status |
|----|----------|--------|--------|
| profile.insert.minimal.* | Profile exists; not `is_pro` on shell | duplicate signup shell; `is_pro: false` | **pass** |
| profile.insert.is_pro_false | Omit `is_pro` / no privilege conflict | duplicate shell; omit column | **pass** |
| profile.insert.is_pro_true_denied | Reject | trigger message | **pass** |
| profile.update.self_is_pro_denied | Reject | trigger message | **pass** |
| profile.update.cross_user | No peer update | RLS no-op | **pass** |
| entitlement.pro.resolver | `profile_is_pro_user` true | true | **pass** |
| entitlement.downgraded.resolver | false after cancel | false | **pass** |
| rpc.redeem.authenticated_denied | 403 / no EXECUTE | 42501 permission denied | **pass** |
| rpc.redeem.service_role_ok | `ok` | ok | **pass** |
| rpc.enroll.authenticated_denied | 403 | 403 | **pass** |
| rpc.session_bootstrap.authenticated | 200 | 200 | **pass** |
| rpc.feed_bootstrap.authenticated | 200 | 200 | **pass** |
| rpc.messaging_bootstrap.authenticated | 200 | 200 | **pass** |
| rpc.dashboard_bootstrap_v3.free | 200 | 200 | **pass** |
| rpc.aggregate_charts.free_denied | TRAXPRO exception | P0001 TRAXPRO_PREMIUM_ANALYTICS | **pass** |
| rpc.aggregate_charts.pro_allowed | 200 | 200 | **pass** |
| trading_preferences.free_premium_stripped | Premium nulled | stripped | **pass** |
| trading_preferences.account_override.free_denied | Blocked | account guard message | **pass** |
| trading_preferences.revision_bumps | Revision row added | 1 → 2 in `trading_preference_revisions` | **pass** |
| trading_preferences.pro_premium_persists | `target_rr` set | 3 | **pass** |
| isolation.notifications | 0 peer rows | 0 | **pass** |
| rpc.dashboard_bootstrap.unauthenticated | 401/403 | 401 | **pass** |
| rpc.profile_is_pro_user.authenticated_denied | 403 | 403 | **pass** |
| enforcement.disabled.charts_allowed | Charts 200 when flag off | 200; flag restored | **pass** |
| enforcement.restored.enabled | Restore prior flag | true | **pass** |
| ai.bff.fail_closed | — | — | **not_executed** |
| creator.bff.http_redeem | — | — | **not_executed** |
| apple.sync.http | — | — | **not_executed** |

## Not executed (explicit)

| ID | Reason | Alternative coverage |
|----|--------|----------------------|
| `ai.bff.fail_closed` | No staging app URL in suite; avoid live settings denial | `lib/server/requireAIFeatureEntitlement.test.ts` (4 unit tests) |
| `creator.bff.http_redeem` | Next.js BFF not invoked | Service-role RPC + authenticated deny paths |
| `apple.sync.http` | No signed Apple JWS fixture | Disposable Stripe-like profile fields + `profile_is_pro_user` |

## `is_pro = true` vs `profile_is_pro_user()` — investigation

**Current staging (2026-12-12):** `0` profiles with `is_pro = true` and resolver **false** (4 rows with `is_pro = true`, all resolver **true**).

`profile_is_pro_user` OR-chain (see `20260929150000_monetization_runtime_config.sql`):

1. `coalesce(p.is_pro, false)`
2. `coalesce(p.creator_access, false)`
3. `subscription_status` in `active` / `trialing`
4. `trial_end > now()`
5. Early-access campaign `traxs_pro_for_life_v1` (active window)
6. `profile_has_active_apple_subscription(p_user_id)`
7. `launch_access_grant_applies(p_user_id)`

**Logic:** For an existing profile row, if `is_pro` is **true**, condition (1) alone makes the resolver **true**. A mismatch (`is_pro` true, resolver false) is therefore **not possible** on the current function unless:

- The row is missing in `profiles` for that UUID (resolver returns NULL/false), or
- A **different** `profile_is_pro_user` definition was deployed temporarily, or
- The earlier **5-row** figure was from a different query window / environment snapshot (implementation report at `04:53` UTC showed 5; `04:57+` shows 0).

Staging rows with `is_pro = true` today also show `stripe_active_trialing: true` on the `subscription_status` arm (dual entitlement signals). **No seeded accounts were modified.**

## Profile INSERT / `is_pro: false` vs column grants

Regression confirms:

- Signup creates a profile shell without client INSERT (`23505` duplicate); shell has **`is_pro: false`**.
- Explicit client INSERT **omitting** `is_pro` is the supported path.
- `is_pro: true` INSERT is **rejected** by trigger.
- Column-level **INSERT revoke** on `is_pro` means clients should **omit** privileged columns and rely on DB defaults (documented in test detail).

## Rollback script verification

`entitlement-phase1-verify-rollback-grants.mjs` checks:

- Pre-migration snapshot summary present (`auth_exec: 454`).
- Historical `redeem_creator_access_code` was `authenticated` executable.
- Post-migration: anon/authenticated **cannot** execute redeem; service role **can**.

Full grant replay still requires `entitlement-phase1-capture-function-grants.mjs` output against `entitlement-phase1-pre-migration-grants-summary.json`.

## Previously released iOS compatibility

| Contract | Phase 1 impact |
|----------|----------------|
| `rpc_v1_analytics_dashboard_bootstrap_v3` | Still **200** for Free; no new preset restrictions (F4) |
| Chart RPCs | Same `TRAXPRO_PREMIUM_ANALYTICS_REQUIRED` / 400 for Free when enforcement on (existing iOS handling in `DashboardPremiumChartsRPCGateTests`) |
| Session / feed / messaging bootstraps | **200** with authenticated EXECUTE |
| Signup profile | OAuth/email shells remain; no client `is_pro: true` required |
| Trading preferences | Free premium strip + override guard behavior unchanged in product terms |

## Remaining blockers

1. **HTTP BFF paths** (AI fail-closed 503, creator `/api/creator/redeem`, Apple sync) need a configured staging app base URL and/or signed Apple fixtures for full E2E.
2. **Full grant rollback replay** needs a complete pre-migration JSON capture (not only summary snapshot).
3. **Production promotion** of migrations (including `traxpro_assert` grant correction) — explicitly out of scope until PO approves.

## Reusable suite artifacts

| File | Role |
|------|------|
| `supabase/staging/scripts/entitlement-phase1-security-regression.mjs` | Main regression |
| `supabase/staging/scripts/entitlement-phase1-verify-rollback-grants.mjs` | Grant / rollback sanity |
| `supabase/staging/scripts/entitlement-phase1-capture-function-grants.mjs` | Full EXECUTE inventory |
| `supabase/staging/scripts/lib/entitlement-phase1-regression-helpers.mjs` | Shared RPC/test helpers |