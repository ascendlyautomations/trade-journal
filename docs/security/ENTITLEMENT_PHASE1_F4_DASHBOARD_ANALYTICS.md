# F4 — Dashboard analytics bootstrap (Phase 1 decision)

## Scope

Audit finding F4 questioned missing `traxpro_assert_feature_access` on
`rpc_v1_analytics_dashboard_bootstrap_v3`. Phase 1 adjustments **do not**
introduce new Free-tier product restrictions.

## Current product rules (verified)

| Surface | Free (enforcement on) | Pro |
|--------|------------------------|-----|
| `rpc_v1_analytics_dashboard_bootstrap_v3` | **Allowed** — compact **metrics-only** presets (`d7`, `d30`, `d90`, `ytd`, `all`) + accounts metadata | Same payload |
| `rpc_v1_analytics_dashboard_aggregate_charts_v3` | **Denied** server-side (`TRAXPRO_PREMIUM_ANALYTICS_REQUIRED`) | Allowed |
| `rpc_v1_analytics_dashboard_account_charts_v3` | **Denied** server-side | Allowed |
| iOS UI | `DashboardPremiumChartsRemotePolicy` skips premium chart RPCs; bootstrap KPIs still load | Full remote charts |
| Web dashboard | Client trade cache path (flag-dependent); no bootstrap RPC in default `app/` path | N/A |

Bootstrap compact payloads use `analytics_dashboard_metrics_multi_preset_bundles`
(metrics from `trade_daily_stats`). They do **not** ship equity, distributions, or
insights blocks (those are chart RPCs, already gated).

## Phase 1 action

**No SQL change** to `rpc_v1_analytics_dashboard_bootstrap_v3`.

Server-side enforcement already matches product intent:

- Free users: dashboard KPI metrics + account shell (intended).
- Premium chart bundles: blocked at chart RPCs (existing migration
  `20261124130000_traxpro_premium_server_enforcement.sql`).

## Residual risk (documented, not expanded in Phase 1)

Clients that ignore UI gates and call chart RPCs directly are blocked when
enforcement is on. Bootstrap metrics remain readable to Free accounts by design
(same as iOS shipped behavior with `dashboardAnalyticsV3`).