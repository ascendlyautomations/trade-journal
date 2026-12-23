#!/usr/bin/env node
/**
 * Builds TradeTraxs_Analytics_Reference_4_Months.xlsx from generated CSVs.
 * Independent calculations live in scripts/analytics-reference/core.mjs
 */

import { createRequire } from "node:module"
const require = createRequire(import.meta.url)
const ExcelJS = require("exceljs")
import { existsSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { generateReferenceBundle } from "./generate-analytics-reference-dataset.mjs"
import {
  ACCOUNTS,
  CALC_REF_TIMESTAMP,
  DB_SEED_NAMESPACE,
  METRIC_DEFINITIONS,
  NAMESPACE,
  PRNG_SEED,
  SEED_ID,
  TARGET_USER,
  TRADING_RULES,
} from "./analytics-reference/core.mjs"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const OUT_DIR = join(ROOT, "docs", "analytics-reference", "4-month-benchmark")
const WORKBOOK_NAME = "TradeTraxs_Analytics_Reference_4_Months.xlsx"

function sheetFromObjects(workbook, name, rows) {
  const ws = workbook.addWorksheet(name.slice(0, 31))
  if (!rows.length) {
    ws.addRow(["empty"])
    return ws
  }
  const headers = Object.keys(rows[0])
  ws.addRow(headers)
  for (const r of rows) ws.addRow(headers.map((h) => r[h]))
  ws.views = [{ state: "frozen", ySplit: 1 }]
  return ws
}

async function main() {
  const bundle = generateReferenceBundle()
  const { trades, checkIns, period, allMetrics, psych, calendar, equity, filterMatrix, verification, manifest } =
    bundle

  const wb = new ExcelJS.Workbook()
  wb.creator = "TradeTraxs analytics reference generator"
  wb.created = new Date()

  const guide = [
    { key: "Test account email", value: TARGET_USER.email },
    { key: "Test account UID", value: TARGET_USER.userId },
    { key: "Dataset generation date (UTC)", value: new Date().toISOString() },
    { key: "Inclusive date range", value: `${period.PERIOD_START} → ${period.PERIOD_END}` },
    { key: "Fixed calc reference timestamp", value: CALC_REF_TIMESTAMP },
    { key: "PRNG seed", value: PRNG_SEED },
    { key: "DB seed id", value: SEED_ID },
    { key: "DB namespace", value: DB_SEED_NAMESPACE },
    { key: "Reference namespace", value: NAMESPACE },
    { key: "Total trades", value: trades.length },
    { key: "Total check-ins", value: checkIns.length },
    { key: "Total accounts", value: ACCOUNTS.length },
    { key: "Timezone / trading day", value: "Calendar day = ET civil entry date; legacy 18:00 ET column in Raw Trades" },
    { key: "Win rate denominator", value: "Priced trades; break-evens included" },
    { key: "Missing R:R", value: "Excluded from R:R averages (not treated as 0)" },
    { key: "P&L / commissions", value: "Reference pnl stored net per row; commission column informational" },
    { key: "Copy trading", value: "Each mirrored trade counted separately unless app rolls up" },
    { key: "Drawdown", value: "Cumulative priced P&L by exit_time, peak-to-trough" },
  ]
  sheetFromObjects(wb, "Reference Guide", guide)

  sheetFromObjects(
    wb,
    "Metric Definitions",
    METRIC_DEFINITIONS.map((m) => ({ ...m }))
  )

  sheetFromObjects(wb, "Raw Trades", trades)
  sheetFromObjects(
    wb,
    "Raw Psychology",
    trades.map((t) => ({
      trade_id: t.trade_id,
      trade_date: t.trade_date,
      conviction: t.conviction,
      execution_quality: t.execution_quality,
      emotion: t.emotion,
      followed_plan: t.followed_plan,
      followed_bias: t.followed_bias,
      market_condition: t.market_condition,
      news_event: t.news_event,
      psychology_notes: t.psychology_notes,
    }))
  )
  sheetFromObjects(wb, "Daily Check-Ins", checkIns)
  sheetFromObjects(
    wb,
    "Trading Accounts",
    ACCOUNTS.map((a) => ({
      account_key: a.key,
      account_name: a.name,
      category: a.category,
      mode: a.mode,
      size: a.size,
      trade_quota: a.quota,
    }))
  )

  sheetFromObjects(wb, "Dashboard", [{ ...allMetrics, ...psych }])
  sheetFromObjects(wb, "Equity Curve", equity)
  sheetFromObjects(wb, "Calendar", calendar)

  const tradesSummary = [
    {
      total_trades: trades.length,
      copy_trade_rows: trades.filter((t) => t.copy_group_id).length,
      missing_pnl_rows: trades.filter((t) => t.pnl == null).length,
    },
  ]
  sheetFromObjects(wb, "Trades", tradesSummary)
  sheetFromObjects(wb, "Psychology Analytics", [psych])
  sheetFromObjects(wb, "Scorecard & Rules", [
    {
      plan_adherence_pct: psych.plan_adherence_pct,
      rule_violations_flagged: allMetrics.rule_violations_flagged,
      rule_compliance_rate_pct: allMetrics.rule_compliance_rate_pct,
      trading_rules_json: JSON.stringify(TRADING_RULES.global),
    },
  ])
  sheetFromObjects(wb, "Streaks", [
    {
      note: "Derive win/loss journal streaks from Calendar + check-ins; SQL seed maintains journal streak fields when applied",
    },
  ])
  sheetFromObjects(wb, "Filter Matrix", filterMatrix)
  sheetFromObjects(wb, "Verification Checklist", verification)

  const stub = (name, note) => sheetFromObjects(wb, name, [{ status: "not_seeded_in_reference_generator", note }])
  stub("Profile", "Visibility-aware stats require profile RPC after account exists")
  stub("Withdrawals", "Payout cycles seeded by SQL runner; amounts not mirrored in JS reference yet")
  stub("Prop Firm Analytics", "Use SQL payout/expense seed + manual cross-check")
  stub("Expense Tracker", "Prop firm expenses namespaced in SQL seed")
  stub("Achievements", "Intentionally not synthetic-seeded (safety)")

  const outPath = join(OUT_DIR, WORKBOOK_NAME)
  await wb.xlsx.writeFile(outPath)

  console.log(`Wrote workbook ${outPath}`)

  if (existsSync(join(OUT_DIR, "reference-trades.csv"))) {
    console.log("CSV exports already in", OUT_DIR)
  }
  console.log(JSON.stringify(manifest.record_counts, null, 2))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})