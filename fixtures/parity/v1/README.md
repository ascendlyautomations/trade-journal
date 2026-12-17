# PARITY_FIXTURE_V1

Cross-platform synthetic trade datasets for analytics parity (TypeScript, Swift, SQL).

- **Bundle:** `parity-fixture-v1.bundle.json`
- **Schema version:** `1`
- **Format id:** `PARITY_FIXTURE_V1`

## Conventions

- Timestamps are ISO-8601 UTC unless noted.
- `expected.*.status`:
  - `approved` — safe regression assertion in CI.
  - `pending_approval` — documents **current** vs **proposed** behavior; CI asserts **current** only.
- Fixture expectations do **not** establish new product policy without an explicit approval record in the case.

## Consumers

| Consumer key | Runtime |
|--------------|---------|
| `legacy_web_dashboard` | `lib/parity/legacyWebPricedMetrics.ts` |
| `calendar_semantics` | `analyticsCalendarDay` / `analyticsLegacyTradingDayKey` / `getPropfirmTradingDay` |
| `sql_trade_daily_stats` | Documented only (no hosted SQL in Phase 3A) |

## SQL loader (staging)

See `supabase/staging/fixtures/parity-v1/README.md` for insert templates — not executed in Phase 3A.