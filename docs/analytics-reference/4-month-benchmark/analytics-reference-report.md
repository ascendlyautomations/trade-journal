# Analytics reference — 4-month benchmark

## Target test account (verify before seeding)

| Field | Value |
|-------|-------|
| Email | `bruh@gmail.com` |
| UID | `65447cf3-ef6c-43c5-a4ad-9f5843214977` |
| Environment | **Staging** (`vasclfbyzwlhngbiwiaq`) — production blocked by runner |

**Staging status (last dry_run):** `auth.users` has **no row** for this UID/email. Create or sign in on staging before `apply`.

## Dataset

| Item | Value |
|------|-------|
| PRNG seed | 20251222 |
| Reference as-of (calendar end) | 2026-12-22 |
| Calc reference timestamp (frozen) | 2026-12-22T23:59:59-05:00 |
| Inclusive period | 2026-08-22 → 2026-12-22 |
| Trades | 480 |
| Check-ins | 66 |
| DB seed namespace | `test_trading_seed:analytics-reference-4mo-001` |
| Reference namespace | `analytics_reference_4mo_v1` |

## Seeding (reuse existing SQL generator)

```bash
# 1) Verify identity (no writes)
npm run staging:seed-test-trading-account -- dry_run \
  --user-id "65447cf3-ef6c-43c5-a4ad-9f5843214977" --email "bruh@gmail.com" \
  --seed-id "analytics-reference-4mo-001"

# 2) Apply after auth.users row exists
SEED_TEST_MONTHS_BACK=4 SEED_TEST_TRADE_COUNT=480 SEED_TEST_CHECK_IN_COUNT=66 \
SEED_TEST_RANDOM_SEED=0.20251222 \
SEED_TEST_TRADING_CONFIRM=yes npm run staging:seed-test-trading-account -- apply \
  --user-id "65447cf3-ef6c-43c5-a4ad-9f5843214977" --email "bruh@gmail.com" \
  --seed-id "analytics-reference-4mo-001"
```

> **Note:** SQL seed uses `current_date` for the window end; for pixel-perfect parity with this workbook, run apply on `2026-12-22` or import CSVs in a follow-up importer.

## Cleanup (namespaced rows only)

```bash
SEED_TEST_TRADING_CONFIRM=yes npm run staging:seed-test-trading-account -- cleanup --user-id "65447cf3-ef6c-43c5-a4ad-9f5843214977" --email "bruh@gmail.com" --seed-id "analytics-reference-4mo-001"
```

## Headline metrics (all accounts, all time in reference period)

```json
{
  "scope": "all_accounts",
  "total_trades": 480,
  "priced_trades": 460,
  "wins": 230,
  "losses": 207,
  "breakeven_trades": 23,
  "win_rate_pct": 50,
  "gross_profit": 63564.73,
  "gross_loss": -57707.39,
  "net_pnl": 5857.34,
  "avg_win": 276.37,
  "avg_loss": -278.78,
  "avg_trade_pnl": 12.73,
  "profit_factor": 1.1,
  "expectancy": 12.73,
  "avg_realized_rr": 0.02,
  "avg_targeted_rr": 2.6,
  "avg_max_rr_reached": 0.3,
  "avg_points": -0.1757,
  "avg_holding_minutes": 58.71,
  "max_drawdown": 17338.9,
  "best_trade_pnl": 573.89,
  "worst_trade_pnl": -574.6,
  "rule_compliance_evaluable": 458,
  "rule_violations_flagged": 87,
  "rule_compliance_rate_pct": 81.66
}
```

## Psychology snapshot

```json
{
  "psychology_coverage_trades_pct": 100,
  "avg_conviction": 3.34,
  "avg_execution_quality": 2.9,
  "plan_adherence_pct": 57.92,
  "check_in_count": 66,
  "complete_check_in_count": 62,
  "matched_trading_days": 53,
  "avg_sleep_hours": 6.61,
  "avg_stress_level": 2.55
}
```

## Ambiguities (independent calc vs app)

- Scorecard composite — uses `lib/scorecard` gates; reference provides rule flags + plan adherence only.
- Rule compliance % — app uses `useTradingRulesCompliance` revision history; reference uses `intentional_rule_violation`.
- Copy-trading counts — follower rows are separate trades in reference; confirm rollup in UI.
- Profit factor with zero losses — app may show ∞ / em dash; reference uses `null`.
- TraxPro-only sections — compute expected rows here; verify on account with staging entitlement fixture.

## Output directory

`/Users/TradeTraxs/Developer/trade-journal/docs/analytics-reference/4-month-benchmark`
