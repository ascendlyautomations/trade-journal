# Seed test trading account (staging)

Reusable synthetic journal population via `scripts/seed-test-trading-account.sql` and the guarded runner `scripts/run-seed-test-trading-account.mjs`.

**Staging:** `vasclfbyzwlhngbiwiaq` via `npm run staging:seed-test-trading-account` (default).

**Production (explicit authorization only):** `fobudrkniacatvilbofw` via `npm run production:seed-test-trading-account` — requires `SEED_TEST_TRADING_PRODUCTION_CONFIRM=yes`, production `.env.local` URL, and `TRADETRAXS_PRODUCTION_DATABASE_URL` (or Supabase SQL with `--print-sql`). Staging runner still blocks production.

## Commands

From repo root with `supabase/staging/.env.local` configured:

```bash
# Preview (no writes) — safe after you set UID/email
npm run staging:seed-test-trading-account -- dry_run \
  --user-id "<YOUR_UUID>" --email "<your@email.com>" \
  --seed-id "staging-comprehensive-001"

# Consistency checks on existing namespaced rows
npm run staging:seed-test-trading-account -- validate \
  --user-id "<YOUR_UUID>" --email "<your@email.com>"

# Apply (requires confirmation)
SEED_TEST_TRADING_CONFIRM=yes npm run staging:seed-test-trading-account -- apply \
  --user-id "<YOUR_UUID>" --email "<your@email.com>"

# Remove only namespaced seed data
SEED_TEST_TRADING_CONFIRM=yes npm run staging:seed-test-trading-account -- cleanup \
  --user-id "<YOUR_UUID>" --email "<your@email.com>"
```

### Optional env overrides

| Variable | Default | Purpose |
|----------|---------|---------|
| `SEED_TEST_SEED_ID` | `staging-comprehensive-001` | Namespace suffix (`test_trading_seed:<id>`) |
| `SEED_TEST_TRADE_COUNT` | `500` | Must match account quota sum in SQL |
| `SEED_TEST_CHECK_IN_COUNT` | `180` | Daily psychology check-ins |
| `SEED_TEST_MONTHS_BACK` | `12` | History window ending today |
| `SEED_TEST_PAYOUT_COUNT` | `12` | Funded cycles + live entries |
| `SEED_TEST_EXPENSE_COUNT` | `24` | Prop firm expenses |
| `SEED_TEST_PSYCH_COVERAGE` | `0.97` | Fraction of trades with psychology tags |
| `SEED_TEST_RANDOM_SEED` | `0.424242` | Postgres `setseed()` |

## Default generated records (apply)

| Entity | Count | Attribution |
|--------|------:|-------------|
| Tagged `accounts` | 5 | `note` prefix `[test_trading_seed:<seed_id>]` |
| `trades` | 500 | `import_fingerprint` `test_trading_seed:<id>:trade:…` |
| `trader_daily_check_ins` | 180 | `notes` prefix `[test_trading_seed:<id>]` |
| `trading_preferences` | 0–1 | Inserted **only if user has no row** |
| `account_payout_cycles` | ~9 | Namespaced `note` |
| `account_payout_entries` | ~3 | Namespaced `note` |
| `prop_firm_expenses` | up to 24 | Namespaced `notes` |

### Five accounts (trade quotas)

| Account | Category / mode | Size | Trades |
|---------|-----------------|------|-------:|
| Personal Live | Personal / Live | 25k | 150 |
| Apex 50K Funded | Prop Firm / Funded | 50k | 120 |
| Apex 150K Funded | Prop Firm / Funded | 150k | 100 |
| Apex 50K Evaluation | Prop Firm / Eval | 50k | 80 |
| Practice Sim | Personal / Sim | 50k | 50 |

## Safety

- **Manual data:** Non-namespaced trades, accounts, check-ins, and existing `trading_preferences` are not updated.
- **Idempotency:** Trades skipped when `import_fingerprint` exists; check-ins skipped when a row exists for that date (manual check-in preserved).
- **Cleanup:** Deletes namespaced payouts, expenses, trades, check-ins; drops tagged accounts only when no trades reference them.
- **Integrations:** No broker OAuth, webhooks, or payment providers — DB rows only.

## Analytics compatibility

- P&L / R:R / points aligned with `lib/tradePointsAndRealizedRr.ts`
- Psychology enums match trade form catalogs; check-in stress scale post-20260928
- Correlated sleep/stress vs win rate, drawdown periods, rule-violation sample (`dollar_risk` spikes, `followed_plan` false)
- Scorecard: default `trading_preferences` when absent + mixed compliant / non-compliant trades

## Limitations

- Does not target a single pre-existing manual `accounts.id` — uses five new tagged synthetic accounts.
- Custom `SEED_TEST_TRADE_COUNT` requires editing trade quotas in `_tt_seed_accounts` inside the SQL file.
- Does not seed achievements, posts, AI coach threads, or copy-trading groups.
- `trading_preferences` cleanup is **not** performed (manual rules preserved).
- SQL Editor `apply`/`cleanup` blocked unless run through guarded runner.