# Phase 1 RPC EXECUTE classification (summary)

Full machine list: run `node supabase/staging/scripts/entitlement-phase1-capture-function-grants.mjs` after setting `TRADETRAXS_STAGING_DATABASE_URL`.

## Deny `authenticated` EXECUTE (`entitlement_phase1_function_authenticated_denied`)

| Class | Functions |
|-------|-----------|
| Entitlement / billing integration | `redeem_creator_access_code`, `enroll_early_access`, `profile_is_pro_user`, `free_plan_limits_enforced`, `launch_access_grant_applies` |

**Not denied:** `traxpro_assert_feature_access` — must remain **`authenticated` EXECUTE** so INVOKER analytics RPCs can call it (verified in Phase 1 regression).
| Admin / demo / AI | `rpc_v1_admin%`, `rpc_v1_demo%`, `rpc_v1_ai_%` |
| Ingest / shadow / workers | `rpc_v1_product_events_ingest`, `rpc_v1_analytics_shadow_compare_range`, `list_account_deletions_due_for_permanent_delete`, `account_deletion_still_due` |

## Allow `authenticated` EXECUTE

All other `public` functions after reconciliation (≈456 on staging post-migration), including:

- Screen bootstraps: `rpc_v1_session_bootstrap`, `rpc_v2_messaging_bootstrap`, `rpc_v1_feed_bootstrap`, …
- Analytics: `rpc_v1_analytics_dashboard_bootstrap_v3`, calendar/dashboard chart RPCs, `rpc_v1_analytics_revision`
- Account lifecycle RPCs callable by signed-in users (`schedule_own_account_deletion`, etc.)
- Admin **bundles** granted to `authenticated` with in-function `admin_users` checks (`admin_product_analytics_bundle`, …) — distinct from `rpc_v1_admin%` demo tooling

## Allow `anon` EXECUTE (guest / public discovery)

Helper `entitlement_phase1_function_anon_allowed`: leaderboard, public profile bootstrap, explore/guest room RPCs, story read helpers, `profile_is_visible_to_viewer`, etc.

## Default privileges

New functions in `public` default to **service_role EXECUTE only** unless a migration adds grants.

## Staging bootstrap

Do **not** re-run `GRANT EXECUTE ON ALL FUNCTIONS` from legacy 007. Use `009_entitlement_phase1_function_execute_allowlist.sql` or re-apply migration helpers.