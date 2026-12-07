# P3-002 — Staging fixture date refresh

Staging only (`vasclfbyzwlhngbiwiaq`). Shifts **namespace-tagged** synthetic rows (`wp000e:v1`, `wp000f:v1`) — does not reset the database.

## Commands

```bash
# Dry-run inventory + planned shift
npm run staging:p3-002-inventory

# Apply (requires confirmation)
P3_002_FIXTURE_REFRESH_CONFIRM=yes npm run staging:p3-002-refresh

# Optional deterministic reference day
FIXTURE_REFERENCE_DATE=2026-12-07 P3_002_FIXTURE_REFRESH_CONFIRM=yes npm run staging:p3-002-refresh
```

## Rollback

Before apply, trades snapshot is written to:

`supabase/staging/artifacts/p3-002-rollback-trades.json`

Restore by updating `trades` rows from that JSON (id + date columns), or re-shift by `-shift_days`.

## Financial anchors

WP-000E journal fingerprint scope preserves **87 trades**, **$6,769.73** total PnL, **MF1-01 $250.50**. Current-period dashboard totals will change after rebasing.

## Generators

`fixtures/shared/reference-dates.mjs` drives WP-000E primary journal window for **new** seeds. In-place refresh uses `fixtures/p3-002/build-refresh-sql.mjs`.