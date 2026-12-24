#!/usr/bin/env node
/**
 * Rebuild expected analytics + workbook from persisted production export CSVs.
 */
import ExcelJS from "exceljs"
import { createRequire } from "node:module"
import { readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs"
import { resolve, dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  aggregateMetrics,
  buildCalendarRows,
  buildEquityCurve,
  buildFilterMatrix,
  buildVerificationChecklist,
  groupBy,
  psychologyAggregates,
  toCsv,
  CALC_REF_TIMESTAMP,
  PRNG_SEED,
  SEED_ID,
  TARGET_USER,
  METRIC_DEFINITIONS,
  DB_SEED_NAMESPACE,
} from "./analytics-reference/core.mjs"
import {
  normalizeWithdrawalRows,
  normalizeExpenseRows,
  expandReferencePropFirmExpenses,
  referenceExpenseThroughDate,
  businessSummary,
  monthlyFinancialBreakdown,
  expenseCategoryBreakdown,
  perAccountFinancialBreakdown,
  buildFinancialTimeframeMatrix,
  buildFinancialAccountFilterMatrix,
  buildFinancialVerificationRows,
} from "./analytics-reference/financial-core.mjs"
import { countMatchedCheckInTradingDays } from "../lib/psychology/correlate.ts"
import { buildBenchmarkFundedPropFirmReference } from "./analytics-reference/benchmark-payout-cycle-replay.mjs"

const require = createRequire(import.meta.url)
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const exportDir = join(root, "docs", "analytics-reference", "4-month-benchmark", "production-export")
const outDir = join(root, "docs", "analytics-reference", "4-month-benchmark")

function parseCsv(text) {
  const lines = text.trim().split("\n")
  const headers = lines[0].split(",")
  return lines.slice(1).map((line) => {
    const cols = []
    let cur = ""
    let q = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (q) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"'
          i++
        } else if (ch === '"') q = false
        else cur += ch
      } else if (ch === '"') q = true
      else if (ch === ",") {
        cols.push(cur)
        cur = ""
      } else cur += ch
    }
    cols.push(cur)
    const row = {}
    headers.forEach((h, idx) => {
      let v = cols[idx] ?? ""
      if (v === "true") v = true
      else if (v === "false") v = false
      else if (v !== "" && /^-?\d+(\.\d+)?$/.test(v)) v = Number(v)
      row[h] = v
    })
    return row
  })
}

function sheetFromObjects(workbook, name, rows) {
  const ws = workbook.addWorksheet(name.slice(0, 31))
  if (!rows.length) {
    ws.addRow(["empty"])
    return
  }
  const headers = Object.keys(rows[0])
  ws.addRow(headers)
  for (const r of rows) ws.addRow(headers.map((h) => r[h]))
  ws.views = [{ state: "frozen", ySplit: 1 }]
}

async function main() {
  const tradesJsonPath = join(exportDir, "persisted-trades.json")
  const tradesPath = join(exportDir, "persisted-trades.csv")
  const checkPath = join(exportDir, "persisted-daily-checkins.csv")
  if (!existsSync(tradesJsonPath) && !existsSync(tradesPath)) {
    throw new Error(`Missing ${tradesJsonPath} or ${tradesPath}`)
  }

  const trades = existsSync(tradesJsonPath)
    ? JSON.parse(readFileSync(tradesJsonPath, "utf8"))
    : parseCsv(readFileSync(tradesPath, "utf8"))
  const checkIns = existsSync(checkPath) ? parseCsv(readFileSync(checkPath, "utf8")) : []

  const accountsPath = join(exportDir, "persisted-accounts.json")
  const cyclesPath = join(exportDir, "persisted-payout-cycles.json")
  const entriesPath = join(exportDir, "persisted-payout-entries.json")
  const expensesPath = join(exportDir, "persisted-prop-expenses.json")
  const accountsMeta = existsSync(accountsPath) ? JSON.parse(readFileSync(accountsPath, "utf8")) : { accounts: [] }
  const payoutCycles = existsSync(cyclesPath) ? JSON.parse(readFileSync(cyclesPath, "utf8")) : []
  const payoutEntries = existsSync(entriesPath) ? JSON.parse(readFileSync(entriesPath, "utf8")) : []
  const propExpenses = existsSync(expensesPath) ? JSON.parse(readFileSync(expensesPath, "utf8")) : []
  const accountsById = new Map((accountsMeta.accounts ?? []).map((a) => [a.id, a]))

  const withdrawals = normalizeWithdrawalRows(payoutCycles, payoutEntries, accountsById)
  const expensesExpanded = expandReferencePropFirmExpenses(propExpenses)
  const expenses = normalizeExpenseRows(expensesExpanded, accountsById)
  const totalWithdrawalsUsd = Math.round(withdrawals.reduce((s, w) => s + w.amount_usd, 0) * 100) / 100
  const expenseTotalUsd =
    Math.round(expenses.reduce((s, e) => s + e.total_cost_usd, 0) * 100) / 100
  const financialHeadline = {
    withdrawal_count: withdrawals.length,
    total_withdrawals_usd: totalWithdrawalsUsd,
    tracker_expense_total_usd: expenseTotalUsd,
    tracker_net_income_usd:
      Math.round((totalWithdrawalsUsd - expenseTotalUsd) * 100) / 100,
    ...businessSummary(withdrawals, expenses, null),
  }
  const monthlyFinancials = monthlyFinancialBreakdown(withdrawals, expenses)
  const expenseByCategory = expenseCategoryBreakdown(expenses)
  const accountFinancials = perAccountFinancialBreakdown(withdrawals, expenses)
  const financialTimeframeMatrix = buildFinancialTimeframeMatrix(withdrawals, expenses, {
    start: trades.map((t) => t.trade_date).filter(Boolean).sort()[0],
    end: trades.map((t) => t.trade_date).filter(Boolean).sort().slice(-1)[0],
  })
  const financialAccountMatrix = buildFinancialAccountFilterMatrix(withdrawals, expenses)
  const financialVerification = buildFinancialVerificationRows(financialTimeframeMatrix, financialHeadline)

  const dates = trades.map((t) => t.trade_date).filter(Boolean).sort()
  const periodStart = dates[0]
  const periodEnd = dates[dates.length - 1]

  const allMetrics = aggregateMetrics(trades, "all_accounts")
  const psych = psychologyAggregates(trades, checkIns)
  const checkInsForMatch = checkIns.map((c) => ({
    id: c.check_in_id ?? c.id ?? "ci",
    ownerProfileId: TARGET_USER.userId,
    checkInDate: c.check_in_date,
    sleepHours: Number(c.sleep_hours ?? 0),
    sleepQuality: Number(c.sleep_quality ?? 0),
    morningRating: Number(c.morning_rating ?? 0),
    stressLevel: Number(c.stress_level ?? 0),
    energyLevel: Number(c.energy_level ?? 0),
    focusLevel: Number(c.focus_level ?? 0),
    notes: c.notes ?? null,
    createdAt: c.check_in_date,
    updatedAt: c.check_in_date,
  }))
  const psychTradeFields = trades
    .filter((t) => t.entry_time)
    .map((t) => ({
      entry_time: t.entry_time,
      created_at: t.entry_time,
      exit_time: t.exit_time,
    }))
  const checkInCoverage = countMatchedCheckInTradingDays(psychTradeFields, checkInsForMatch)
  psych.matched_trading_days = checkInCoverage.matchedTradingDays
  psych.trading_days_in_scope = checkInCoverage.tradingDays
  psych.check_in_record_count = checkIns.length
  const calendar = buildCalendarRows(trades, periodStart, periodEnd)
  const equity = buildEquityCurve(trades)
  const filterMatrix = buildFilterMatrix(trades)
  const verification = [...buildVerificationChecklist(trades, filterMatrix), ...financialVerification]

  const propFirmFunded = buildBenchmarkFundedPropFirmReference({
    trades,
    payoutCycles,
    accounts: accountsMeta.accounts ?? [],
    namespace: DB_SEED_NAMESPACE,
  })

  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, "reference-trades.csv"), readFileSync(tradesPath))
  writeFileSync(join(outDir, "expected-dashboard.csv"), toCsv(Object.keys(allMetrics), [allMetrics]))
  writeFileSync(join(outDir, "expected-psychology-analytics.csv"), toCsv(Object.keys(psych), [psych]))
  writeFileSync(join(outDir, "expected-calendar-daily.csv"), toCsv(Object.keys(calendar[0]), calendar))
  writeFileSync(join(outDir, "expected-equity-curve.csv"), toCsv(Object.keys(equity[0]), equity))
  writeFileSync(join(outDir, "expected-filter-matrix.csv"), toCsv(Object.keys(filterMatrix[0]), filterMatrix))
  writeFileSync(
    join(outDir, "verification-checklist-template.csv"),
    toCsv(Object.keys(verification[0]), verification)
  )
  if (propFirmFunded.length) {
    writeFileSync(
      join(outDir, "expected-propfirm-funded.csv"),
      toCsv(Object.keys(propFirmFunded[0]), propFirmFunded)
    )
  }

  const manifest = {
    seed_id: SEED_ID,
    namespace: DB_SEED_NAMESPACE,
    environment: "production",
    project_ref: "fobudrkniacatvilbofw",
    target_user: TARGET_USER,
    calc_ref_timestamp: CALC_REF_TIMESTAMP,
    prng_seed: PRNG_SEED,
    period: { start: periodStart, end: periodEnd },
    record_counts: {
      trades: trades.length,
      check_ins: checkIns.length,
      payout_cycles: payoutCycles.length,
      payout_entries: payoutEntries.length,
      prop_firm_expenses: propExpenses.length,
    },
    financial_headline: financialHeadline,
    expense_reference_through: referenceExpenseThroughDate(),
    check_in_coverage: checkInCoverage,
    analytics_all_accounts: allMetrics,
    psychology: psych,
    prop_firm_funded_accounts: propFirmFunded,
    cleanup_command: `SEED_TEST_TRADING_PRODUCTION_CONFIRM=yes SEED_TEST_TRADING_CONFIRM=yes npm run production:seed-test-trading-account -- cleanup --user-id "${TARGET_USER.userId}" --email "${TARGET_USER.email}" --seed-id "${SEED_ID}"`,
    cleanup_financials_command: `SEED_TEST_TRADING_PRODUCTION_CONFIRM=yes SEED_TEST_TRADING_CONFIRM=yes SEED_FINANCIALS_CONFIRM=yes node scripts/seed-production-benchmark-financials.mjs cleanup`,
    exported_from: exportDir,
    rebuilt_at: new Date().toISOString(),
  }
  writeFileSync(join(outDir, "seed-manifest.json"), JSON.stringify(manifest, null, 2) + "\n")

  const wb = new ExcelJS.Workbook()
  sheetFromObjects(wb, "Reference Guide", [
    { key: "Environment", value: "production fobudrkniacatvilbofw" },
    { key: "Account", value: TARGET_USER.email },
    { key: "UID", value: TARGET_USER.userId },
    { key: "Seed namespace", value: DB_SEED_NAMESPACE },
    { key: "Period", value: `${periodStart} → ${periodEnd}` },
    { key: "Calc ref timestamp", value: CALC_REF_TIMESTAMP },
    { key: "Source", value: "production-export persisted rows" },
    { key: "Trading P&L (all accounts)", value: allMetrics.net_pnl },
    { key: "Total withdrawals (ledger)", value: financialHeadline.total_withdrawals_usd },
    { key: "Prop firm payouts (cycles)", value: financialHeadline.prop_firm_payouts_usd },
    { key: "Prop firm expenses", value: financialHeadline.total_expenses_usd },
    { key: "Net prop firm business profit", value: financialHeadline.net_prop_business_profit_usd },
    { key: "ROI % (payouts/spent)", value: financialHeadline.roi_percent },
    {
      key: "Double-counting guard",
      value: "Live withdrawals ≠ expense-tracker payouts; business net uses funded cycles only",
    },
    { key: "Expense expansion through", value: referenceExpenseThroughDate() },
    { key: "Tracker net income", value: financialHeadline.tracker_net_income_usd },
    { key: "Check-in records", value: checkIns.length },
    {
      key: "Matched trading days",
      value: `${checkInCoverage.matchedTradingDays} matched / ${checkInCoverage.tradingDays} trading days`,
    },
    {
      key: "Prop firm metrics note",
      value:
        "Funded balance/cycle P&L use active payout cycle + trade sim; lifetime P&L ignores payout withdrawals; payouts are not subtracted twice from trade history",
    },
    ...propFirmFunded.flatMap((row) => [
      {
        key: `${row.accountName} — current balance`,
        value: row.displayCurrentBalance,
      },
      {
        key: `${row.accountName} — lifetime P&L`,
        value: row.lifetimePnl,
      },
      {
        key: `${row.accountName} — cycle P&L`,
        value: row.cyclePnl,
      },
      {
        key: `${row.accountName} — recorded payouts`,
        value: row.payoutsTotal,
      },
      {
        key: `${row.accountName} — drawdown room`,
        value: row.cycleFailed || row.trailingBreached ? "Breached" : row.drawdownRoom,
      },
    ]),
  ])
  sheetFromObjects(wb, "Metric Definitions", METRIC_DEFINITIONS)
  sheetFromObjects(wb, "Raw Trades", trades)
  sheetFromObjects(wb, "Daily Check-Ins", checkIns)
  sheetFromObjects(wb, "Dashboard", [{ ...allMetrics, ...psych }])
  sheetFromObjects(wb, "Equity Curve", equity)
  sheetFromObjects(wb, "Calendar", calendar)
  sheetFromObjects(wb, "Filter Matrix", filterMatrix)
  sheetFromObjects(wb, "Raw Withdrawals", withdrawals)
  sheetFromObjects(wb, "Raw Expenses", expenses)
  sheetFromObjects(wb, "Financial Headline", [financialHeadline])
  sheetFromObjects(wb, "Monthly Financials", monthlyFinancials)
  sheetFromObjects(wb, "Expense Categories", expenseByCategory)
  sheetFromObjects(wb, "Account Financials", accountFinancials)
  sheetFromObjects(wb, "Financial Timeframes", financialTimeframeMatrix)
  sheetFromObjects(wb, "Financial Filters", financialAccountMatrix)
  sheetFromObjects(wb, "Verification Checklist", verification)
  if (propFirmFunded.length) {
    sheetFromObjects(wb, "Prop Firm Funded", propFirmFunded)
  }

  const xlsxPath = join(outDir, "TradeTraxs_Analytics_Reference_4_Months.xlsx")
  await wb.xlsx.writeFile(xlsxPath)

  console.log(
    JSON.stringify(
      { xlsxPath, allMetrics, financialHeadline, psych, period: { periodStart, periodEnd } },
      null,
      2
    )
  )
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})