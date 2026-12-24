/**
 * Independent financial reference math from persisted payout + expense exports.
 */
import { occurrenceDates } from "../../lib/expenseRecurrence.ts"
import { CALC_REF_TIMESTAMP, parseAsOfEt } from "./core.mjs"

/** Civil date through which recurring benchmark expenses are expanded (matches app `through`). */
export function referenceExpenseThroughDate() {
  const ref = CALC_REF_TIMESTAMP.trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(ref)) return ref.slice(0, 10)
  const asOf = parseAsOfEt()
  const y = asOf.getFullYear()
  const m = String(asOf.getMonth() + 1).padStart(2, "0")
  const d = String(asOf.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

/** Mirrors `expandPropFirmExpenses` for reference workbooks (recurrence engine unchanged in app). */
export function expandReferencePropFirmExpenses(exportRows, through = referenceExpenseThroughDate()) {
  const out = []
  for (const row of exportRows) {
    const recurrence =
      row.recurrence === "weekly" || row.recurrence === "monthly" || row.recurrence === "yearly"
        ? row.recurrence
        : null
    const dates = occurrenceDates(row.date_paid, recurrence, through)
    if (dates.length <= 1) {
      out.push({ ...row, date_paid: row.date_paid, expansion_key: row.id })
      continue
    }
    for (const datePaid of dates) {
      out.push({
        ...row,
        date_paid: datePaid,
        expansion_key: `${row.id}:${datePaid}`,
      })
    }
  }
  return out
}

export function moneyToCents(value) {
  if (value == null || value === "") return 0
  const n = Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100)
}

export function centsToUsd(cents) {
  return Math.round(cents) / 100
}

function civilDayFromIso(iso) {
  if (!iso) return ""
  const s = String(iso)
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  return s.slice(0, 10)
}

function monthKey(civil) {
  return civil.slice(0, 7)
}

export function civilBoundsForTimeframe(timeframeKey, asOf = parseAsOfEt()) {
  const y = asOf.getFullYear()
  const m = asOf.getMonth()
  const d = asOf.getDate()
  const endCivil = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`

  const civilGte = (start) => ({ start, end: endCivil })

  switch (timeframeKey) {
    case "all_time":
      return null
    case "last_7_days": {
      const start = new Date(asOf)
      start.setDate(start.getDate() - 6)
      return civilGte(
        `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`
      )
    }
    case "last_30_days": {
      const start = new Date(asOf)
      start.setDate(start.getDate() - 29)
      return civilGte(
        `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`
      )
    }
    case "last_90_days": {
      const start = new Date(asOf)
      start.setDate(start.getDate() - 89)
      return civilGte(
        `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`
      )
    }
    default:
      if (timeframeKey.startsWith("custom:")) {
        const [, start, end] = timeframeKey.split(":")
        return { start, end }
      }
      return null
  }
}

export function inCivilRange(civil, bounds) {
  if (!bounds) return true
  return civil >= bounds.start && civil <= bounds.end
}

export function normalizeWithdrawalRows(cycles, entries, accountsById) {
  const rows = []
  for (const c of cycles) {
    const acc = accountsById.get(c.account_id) ?? {}
    rows.push({
      id: c.id,
      source: "funded_cycle",
      account_id: c.account_id,
      account_name: acc.name ?? c.account_id,
      account_mode: acc.mode ?? "",
      amount_usd: Number(c.payout_amount),
      civil_date: civilDayFromIso(c.ended_at),
      note: c.note,
    })
  }
  for (const e of entries) {
    const acc = accountsById.get(e.account_id) ?? {}
    rows.push({
      id: e.id,
      source: "live_entry",
      account_id: e.account_id,
      account_name: acc.name ?? e.account_id,
      account_mode: acc.mode ?? "",
      amount_usd: Number(e.amount),
      civil_date: civilDayFromIso(e.payout_date),
      note: e.note,
    })
  }
  return rows.sort((a, b) => a.civil_date.localeCompare(b.civil_date))
}

export function normalizeExpenseRows(expenses, accountsById) {
  return expenses.map((e) => {
    const acc = e.account_id ? accountsById.get(e.account_id) : null
    const cost = Number(e.cost_per_account ?? e.cost_per_account_cents / 100)
    const qty = Number(e.quantity ?? 1)
    const total =
      e.total_cost != null
        ? Number(e.total_cost)
        : e.total_cost_cents != null
          ? e.total_cost_cents / 100
          : cost * qty
    return {
      id: e.id,
      account_id: e.account_id,
      account_name: acc?.name ?? "(general)",
      prop_firm_name: e.prop_firm_name,
      expense_type: e.expense_type,
      tracker_kind: e.tracker_kind,
      custom_category: e.custom_category,
      quantity: qty,
      cost_per_account_usd: cost,
      total_cost_usd: total,
      date_paid: e.date_paid,
      month_key: monthKey(e.date_paid),
      notes: e.notes,
    }
  })
}

export function sumWithdrawals(rows, bounds, { propOnly = false, liveOnly = false } = {}) {
  return rows
    .filter((r) => {
      if (propOnly && r.source !== "funded_cycle") return false
      if (liveOnly && r.source !== "live_entry") return false
      return inCivilRange(r.civil_date, bounds)
    })
    .reduce((s, r) => s + r.amount_usd, 0)
}

export function sumExpenses(rows, bounds, { trackerKind = null } = {}) {
  return rows
    .filter((r) => {
      if (trackerKind && r.tracker_kind !== trackerKind) return false
      return inCivilRange(r.date_paid, bounds)
    })
    .reduce((s, r) => s + r.total_cost_usd, 0)
}

export function businessSummary(withdrawals, expenses, bounds) {
  const payoutUsd = sumWithdrawals(withdrawals, bounds, { propOnly: true })
  const spentUsd = sumExpenses(expenses, bounds)
  const netUsd = payoutUsd - spentUsd
  const roiPct = spentUsd > 0 ? (netUsd / spentUsd) * 100 : null
  return {
    prop_firm_payouts_usd: round2(payoutUsd),
    total_expenses_usd: round2(spentUsd),
    net_prop_business_profit_usd: round2(netUsd),
    roi_percent: roiPct == null ? null : round2(roiPct),
  }
}

function round2(n) {
  return Math.round(n * 100) / 100
}

export function monthlyFinancialBreakdown(withdrawals, expenses) {
  const months = new Map()
  const touch = (mk) => {
    if (!months.has(mk)) {
      months.set(mk, {
        month_key: mk,
        live_withdrawals_usd: 0,
        funded_payouts_usd: 0,
        total_withdrawals_usd: 0,
        expenses_usd: 0,
        net_prop_business_usd: 0,
      })
    }
    return months.get(mk)
  }
  for (const w of withdrawals) {
    const row = touch(monthKey(w.civil_date))
    if (w.source === "funded_cycle") row.funded_payouts_usd += w.amount_usd
    else row.live_withdrawals_usd += w.amount_usd
    row.total_withdrawals_usd += w.amount_usd
  }
  for (const e of expenses) {
    const row = touch(e.month_key)
    row.expenses_usd += e.total_cost_usd
  }
  for (const row of months.values()) {
    row.live_withdrawals_usd = round2(row.live_withdrawals_usd)
    row.funded_payouts_usd = round2(row.funded_payouts_usd)
    row.total_withdrawals_usd = round2(row.total_withdrawals_usd)
    row.expenses_usd = round2(row.expenses_usd)
    row.net_prop_business_usd = round2(row.funded_payouts_usd - row.expenses_usd)
  }
  return [...months.values()].sort((a, b) => a.month_key.localeCompare(b.month_key))
}

export function expenseCategoryBreakdown(expenses) {
  const map = new Map()
  for (const e of expenses) {
    const key = e.tracker_kind === "trading_tools" && e.custom_category ? e.custom_category : e.expense_type
    map.set(key, (map.get(key) ?? 0) + e.total_cost_usd)
  }
  return [...map.entries()]
    .map(([category, total_usd]) => ({ category, total_usd: round2(total_usd) }))
    .sort((a, b) => b.total_usd - a.total_usd)
}

export function perAccountFinancialBreakdown(withdrawals, expenses) {
  const map = new Map()
  const touch = (id, name, mode) => {
    if (!map.has(id)) {
      map.set(id, {
        account_id: id,
        account_name: name,
        account_mode: mode,
        withdrawals_usd: 0,
        expenses_usd: 0,
      })
    }
    return map.get(id)
  }
  for (const w of withdrawals) {
    const row = touch(w.account_id, w.account_name, w.account_mode)
    row.withdrawals_usd += w.amount_usd
  }
  for (const e of expenses) {
    if (!e.account_id) continue
    const row = touch(e.account_id, e.account_name, "")
    row.expenses_usd += e.total_cost_usd
  }
  for (const row of map.values()) {
    row.withdrawals_usd = round2(row.withdrawals_usd)
    row.expenses_usd = round2(row.expenses_usd)
  }
  return [...map.values()].sort((a, b) => a.account_name.localeCompare(b.account_name))
}

export function buildFinancialTimeframeMatrix(withdrawals, expenses, customRange) {
  const frames = ["all_time", "last_7_days", "last_30_days", "last_90_days"]
  if (customRange?.start && customRange?.end) {
    frames.push(`custom:${customRange.start}:${customRange.end}`)
  }
  return frames.map((timeframe) => {
    const bounds = civilBoundsForTimeframe(timeframe)
    const biz = businessSummary(withdrawals, expenses, bounds)
    return {
      timeframe,
      calc_ref_timestamp: CALC_REF_TIMESTAMP,
      total_withdrawals_usd: round2(sumWithdrawals(withdrawals, bounds)),
      live_withdrawals_usd: round2(sumWithdrawals(withdrawals, bounds, { liveOnly: true })),
      prop_firm_payouts_usd: biz.prop_firm_payouts_usd,
      total_expenses_usd: biz.total_expenses_usd,
      net_prop_business_profit_usd: biz.net_prop_business_profit_usd,
      roi_percent: biz.roi_percent,
      note: "Prop firm business net uses funded payout cycles only (not live ledger withdrawals). Trading P&L is separate.",
    }
  })
}

export function buildFinancialAccountFilterMatrix(withdrawals, expenses) {
  const scopes = [
    { scope: "all_accounts", pred: () => true },
    { scope: "funded_only", pred: (w) => w.source === "funded_cycle" },
    { scope: "personal_live_only", pred: (w) => w.account_mode === "Live" },
  ]
  return scopes.map(({ scope, pred }) => {
    const scopedW = withdrawals.filter(pred)
    const total = scopedW.reduce((s, w) => s + w.amount_usd, 0)
    return {
      scope,
      withdrawal_count: scopedW.length,
      total_withdrawals_usd: round2(total),
      prop_firm_payouts_usd:
        scope === "funded_only" ? round2(total) : round2(sumWithdrawals(withdrawals, null, { propOnly: true })),
      expenses_usd:
        scope === "all_accounts"
          ? round2(sumExpenses(expenses, null))
          : scope === "funded_only"
            ? round2(
                expenses
                  .filter((e) => e.account_name.includes("Funded") || e.account_name.includes("Evaluation"))
                  .reduce((s, e) => s + e.total_cost_usd, 0)
              )
            : round2(expenses.filter((e) => e.tracker_kind !== "prop_firm").reduce((s, e) => s + e.total_cost_usd, 0)),
    }
  })
}

export function buildFinancialVerificationRows(matrix, headline) {
  const rows = []
  for (const m of matrix) {
    rows.push({
      page: "Expense Tracker / Prop Firm Analytics",
      section: "Portfolio financials",
      metric: "net_prop_business_profit_usd",
      timeframe: m.timeframe,
      expected_raw_value: m.net_prop_business_profit_usd,
      notes: m.note,
    })
    rows.push({
      page: "Expense Tracker / Prop Firm Analytics",
      section: "Portfolio financials",
      metric: "roi_percent",
      timeframe: m.timeframe,
      expected_raw_value: m.roi_percent,
      notes: "",
    })
  }
  rows.push({
    page: "Withdrawals",
    section: "History count",
    metric: "withdrawal_records",
    timeframe: "all_time",
    expected_raw_value: headline.withdrawal_count,
    notes: "Funded cycles + live entries; no eval/sim",
  })
  rows.push({
    page: "Withdrawals",
    section: "Totals",
    metric: "total_withdrawals_usd",
    timeframe: "all_time",
    expected_raw_value: headline.total_withdrawals_usd,
    notes: "Includes live + funded; not trading P&L",
  })
  rows.push({
    page: "Dashboard",
    section: "Payout metrics",
    metric: "prop_firm_payouts_usd",
    timeframe: "all_time",
    expected_raw_value: headline.prop_firm_payouts_usd,
    notes: "Do not add live withdrawals to expense-tracker payout numerator",
  })
  return rows
}