#!/usr/bin/env node
/**
 * Deterministic analytics reference dataset (no DB writes).
 * Default: 4-month benchmark under docs/analytics-reference/4-month-benchmark/
 *
 * Run: npm run generate:analytics-reference
 *      npm run generate:analytics-reference:workbook  (includes xlsx)
 */

import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  ACCOUNTS,
  CALC_REF_TIMESTAMP,
  DB_SEED_NAMESPACE,
  METRIC_DEFINITIONS,
  NAMESPACE,
  PRNG_SEED,
  REFERENCE_AS_OF,
  SEED_ID,
  TARGET_USER,
  TRADE_COUNT,
  TRADING_RULES,
  aggregateMetrics,
  buildCalendarRows,
  buildEquityCurve,
  buildFilterMatrix,
  buildSeedManifest,
  buildVerificationChecklist,
  generateCheckIns,
  generateTrades,
  groupBy,
  psychologyAggregates,
  toCsv,
} from "./analytics-reference/core.mjs"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const OUT_DIR =
  process.env.ANALYTICS_REF_OUT_DIR ??
  join(ROOT, "docs", "analytics-reference", "4-month-benchmark")

export function generateReferenceBundle() {
  const { trades, tradeDays, period } = generateTrades()
  const checkIns = generateCheckIns(tradeDays, trades)
  const allMetrics = aggregateMetrics(trades, "all_accounts")
  const psych = psychologyAggregates(trades, checkIns)
  const calendar = buildCalendarRows(trades, period.PERIOD_START, period.PERIOD_END)
  const equity = buildEquityCurve(trades)
  const filterMatrix = buildFilterMatrix(trades)
  const verification = buildVerificationChecklist(trades, filterMatrix)
  const manifest = buildSeedManifest(trades, checkIns)

  return {
    trades,
    checkIns,
    period,
    allMetrics,
    psych,
    calendar,
    equity,
    filterMatrix,
    verification,
    manifest,
  }
}

function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const bundle = generateReferenceBundle()
  const { trades, checkIns, period, allMetrics, psych, calendar, equity, filterMatrix, verification, manifest } =
    bundle

  const tradeHeaders = Object.keys(trades[0])
  writeFileSync(join(OUT_DIR, "reference-trades.csv"), toCsv(tradeHeaders, trades))

  writeFileSync(
    join(OUT_DIR, "reference-psychology-trades.csv"),
    toCsv(tradeHeaders.filter((h) => /conviction|emotion|execution|followed|psychology|news/.test(h) || h === "trade_id" || h === "trade_date"), trades)
  )

  const checkHeaders = Object.keys(checkIns[0])
  writeFileSync(join(OUT_DIR, "reference-daily-checkins.csv"), toCsv(checkHeaders, checkIns))

  writeFileSync(
    join(OUT_DIR, "reference-trading-accounts.csv"),
    toCsv(
      ["account_key", "account_name", "category", "mode", "size", "sql_label", "trade_quota"],
      ACCOUNTS.map((a) => ({
        account_key: a.key,
        account_name: a.name,
        category: a.category,
        mode: a.mode,
        size: a.size,
        sql_label: a.sql_label,
        trade_quota: a.quota,
      }))
    )
  )

  writeFileSync(join(OUT_DIR, "reference-trading-rules.json"), JSON.stringify(TRADING_RULES, null, 2) + "\n")
  writeFileSync(join(OUT_DIR, "seed-manifest.json"), JSON.stringify(manifest, null, 2) + "\n")

  writeFileSync(join(OUT_DIR, "expected-dashboard.csv"), toCsv(Object.keys(allMetrics), [allMetrics]))
  writeFileSync(
    join(OUT_DIR, "expected-psychology-analytics.csv"),
    toCsv(Object.keys(psych), [psych])
  )

  writeFileSync(join(OUT_DIR, "expected-calendar-daily.csv"), toCsv(Object.keys(calendar[0]), calendar))
  writeFileSync(join(OUT_DIR, "expected-equity-curve.csv"), toCsv(Object.keys(equity[0]), equity))

  const byAccount = [...groupBy(trades, (t) => t.account_key)].map(([k, rows]) => aggregateMetrics(rows, k))
  writeFileSync(
    join(OUT_DIR, "expected-analytics-by-account.csv"),
    toCsv(Object.keys(byAccount[0]), byAccount)
  )

  const bySession = [...groupBy(trades, (t) => t.session)].map(([k, rows]) => aggregateMetrics(rows, k))
  writeFileSync(
    join(OUT_DIR, "expected-analytics-by-session.csv"),
    toCsv(Object.keys(bySession[0]), bySession)
  )

  const byStrategy = [...groupBy(trades, (t) => t.strategy)].map(([k, rows]) => aggregateMetrics(rows, k))
  writeFileSync(
    join(OUT_DIR, "expected-analytics-by-strategy.csv"),
    toCsv(Object.keys(byStrategy[0]), byStrategy)
  )

  const byTicker = [...groupBy(trades, (t) => t.ticker)].map(([k, rows]) => aggregateMetrics(rows, k))
  writeFileSync(
    join(OUT_DIR, "expected-analytics-by-symbol.csv"),
    toCsv(Object.keys(byTicker[0]), byTicker)
  )

  writeFileSync(
    join(OUT_DIR, "expected-filter-matrix.csv"),
    toCsv(Object.keys(filterMatrix[0]), filterMatrix)
  )

  writeFileSync(
    join(OUT_DIR, "verification-checklist-template.csv"),
    toCsv(Object.keys(verification[0]), verification)
  )

  writeFileSync(
    join(OUT_DIR, "metric-definitions.json"),
    JSON.stringify(METRIC_DEFINITIONS, null, 2) + "\n"
  )

  const report = `# Analytics reference — 4-month benchmark

## Target test account (verify before seeding)

| Field | Value |
|-------|-------|
| Email | \`${TARGET_USER.email}\` |
| UID | \`${TARGET_USER.userId}\` |
| Environment | **Staging** (\`vasclfbyzwlhngbiwiaq\`) — production blocked by runner |

**Staging status (last dry_run):** \`auth.users\` has **no row** for this UID/email. Create or sign in on staging before \`apply\`.

## Dataset

| Item | Value |
|------|-------|
| PRNG seed | ${PRNG_SEED} |
| Reference as-of (calendar end) | ${REFERENCE_AS_OF} |
| Calc reference timestamp (frozen) | ${CALC_REF_TIMESTAMP} |
| Inclusive period | ${period.PERIOD_START} → ${period.PERIOD_END} |
| Trades | ${TRADE_COUNT} |
| Check-ins | ${checkIns.length} |
| DB seed namespace | \`${DB_SEED_NAMESPACE}\` |
| Reference namespace | \`${NAMESPACE}\` |

## Seeding (reuse existing SQL generator)

\`\`\`bash
# 1) Verify identity (no writes)
npm run staging:seed-test-trading-account -- dry_run \\
  --user-id "${TARGET_USER.userId}" --email "${TARGET_USER.email}" \\
  --seed-id "${SEED_ID}"

# 2) Apply after auth.users row exists
SEED_TEST_MONTHS_BACK=4 SEED_TEST_TRADE_COUNT=${TRADE_COUNT} SEED_TEST_CHECK_IN_COUNT=${checkIns.length} \\
SEED_TEST_RANDOM_SEED=0.20251222 \\
SEED_TEST_TRADING_CONFIRM=yes npm run staging:seed-test-trading-account -- apply \\
  --user-id "${TARGET_USER.userId}" --email "${TARGET_USER.email}" \\
  --seed-id "${SEED_ID}"
\`\`\`

> **Note:** SQL seed uses \`current_date\` for the window end; for pixel-perfect parity with this workbook, run apply on \`${REFERENCE_AS_OF}\` or import CSVs in a follow-up importer.

## Cleanup (namespaced rows only)

\`\`\`bash
${manifest.cleanup_command}
\`\`\`

## Headline metrics (all accounts, all time in reference period)

\`\`\`json
${JSON.stringify(allMetrics, null, 2)}
\`\`\`

## Psychology snapshot

\`\`\`json
${JSON.stringify(psych, null, 2)}
\`\`\`

## Ambiguities (independent calc vs app)

- Scorecard composite — uses \`lib/scorecard\` gates; reference provides rule flags + plan adherence only.
- Rule compliance % — app uses \`useTradingRulesCompliance\` revision history; reference uses \`intentional_rule_violation\`.
- Copy-trading counts — follower rows are separate trades in reference; confirm rollup in UI.
- Profit factor with zero losses — app may show ∞ / em dash; reference uses \`null\`.
- TraxPro-only sections — compute expected rows here; verify on account with staging entitlement fixture.

## Output directory

\`${OUT_DIR}\`
`

  writeFileSync(join(OUT_DIR, "analytics-reference-report.md"), report)

  console.log(`Wrote analytics reference to ${OUT_DIR}`)
  console.log(JSON.stringify({ allMetrics, psych, manifest: manifest.record_counts }, null, 2))
  return OUT_DIR
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main()
}