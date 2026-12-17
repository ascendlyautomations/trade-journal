# parity-v1 (PARITY_FIXTURE_V1)

Staging SQL helpers for cross-platform parity datasets. **Phase 3A does not execute these against hosted databases.**

Source bundle: `fixtures/parity/v1/parity-fixture-v1.bundle.json`

## Usage (future)

1. Map bundle trades to `trades` insert rows for a dedicated fixture owner UUID (WP-000E namespace).
2. Refresh `trade_daily_stats` via existing refresh RPCs.
3. Compare `rpc_v1_analytics_dashboard_bootstrap_v3` / calendar RPC outputs to bundle `expected.sql_trade_daily_stats` blocks marked `approved`.

Cases with `pending_approval` document known SQL vs legacy web divergence (see PAR-004) and must not gate CI until product approves policy.