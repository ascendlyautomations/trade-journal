import {
  expenseCategoryLabel,
  expenseTrackerKindLabel,
  type PropFirmExpenseRecord,
} from "./propFirmExpenses.ts"
import { expenseRecurrenceLabel } from "./expenseRecurrence.ts"

export function expenseTrackerBarHeight(cents: number, maximum: number): string {
  if (cents <= 0) return "0px"
  return `${Math.max(4, Math.round((cents / maximum) * 112))}px`
}

export type ExpenseHistoryLineMeta = {
  primary: string
  secondary: string
  amountCents: number
}

export function buildExpenseHistoryLineMeta(
  expense: PropFirmExpenseRecord,
  accountName: string | undefined
): ExpenseHistoryLineMeta {
  const recurrence = expenseRecurrenceLabel(expense.recurrence)
  const parts = [
    expenseTrackerKindLabel(expense.trackerKind),
    expenseCategoryLabel(expense),
    recurrence ? recurrence : null,
    expense.datePaid,
    expense.quantity > 1 ? `${expense.quantity} accounts` : null,
    expense.paymentLabel ? expense.paymentLabel : null,
    expense.accountId
      ? accountName?.trim() || "Linked account"
      : null,
  ].filter(Boolean)

  return {
    primary: expense.propFirmName.trim() || "Expense",
    secondary: parts.join(" · "),
    amountCents: expense.totalCostCents,
  }
}

/** KPI tone from signed net cents — does not treat missing data as zero. */
export function expenseTrackerNetTone(
  netCents: number
): "positive" | "negative" | "neutral" {
  if (netCents > 0) return "positive"
  if (netCents < 0) return "negative"
  return "neutral"
}

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const

export type MonthlyIncomeExpensePoint = {
  monthKey: string
  label: string
  incomeCents: number
  expenseCents: number
}

/** Tax-year monthly totals from already-expanded income rows and expenses (presentation only). */
export function buildMonthlyIncomeExpenseSeries(input: {
  year: number
  income: ReadonlyArray<{ dateReceived: string; amountCents: number }>
  expenses: ReadonlyArray<{ datePaid: string; totalCostCents: number }>
}): MonthlyIncomeExpensePoint[] {
  const start = `${input.year}-01-01`
  const end = `${input.year}-12-31`
  const incomeByMonth = new Map<string, number>()
  const expenseByMonth = new Map<string, number>()

  for (const row of input.income) {
    if (row.dateReceived < start || row.dateReceived > end) continue
    const key = row.dateReceived.slice(0, 7)
    incomeByMonth.set(key, (incomeByMonth.get(key) ?? 0) + row.amountCents)
  }
  for (const expense of input.expenses) {
    if (expense.datePaid < start || expense.datePaid > end) continue
    const key = expense.datePaid.slice(0, 7)
    expenseByMonth.set(key, (expenseByMonth.get(key) ?? 0) + expense.totalCostCents)
  }

  return MONTH_SHORT.map((label, index) => {
    const monthKey = `${input.year}-${String(index + 1).padStart(2, "0")}`
    return {
      monthKey,
      label,
      incomeCents: incomeByMonth.get(monthKey) ?? 0,
      expenseCents: expenseByMonth.get(monthKey) ?? 0,
    }
  })
}

export type ExpenseDonutSlice = {
  key: string
  label: string
  totalCents: number
  percent: number
}

const DONUT_COLORS = [
  "var(--tt-accent)",
  "var(--tt-positive)",
  "color-mix(in srgb, var(--tt-accent) 65%, var(--tt-positive))",
  "var(--tt-warning, #f59e0b)",
  "color-mix(in srgb, var(--tt-negative) 70%, var(--tt-accent))",
  "var(--tt-text-muted)",
] as const

export function buildExpenseCategoryDonut(
  rows: ReadonlyArray<{ key: string; label: string; totalCents: number }>
): { slices: ExpenseDonutSlice[]; gradient: string; totalCents: number } {
  const positive = rows.filter((row) => row.totalCents > 0)
  const totalCents = positive.reduce((sum, row) => sum + row.totalCents, 0)
  if (totalCents <= 0) {
    return { slices: [], gradient: "conic-gradient(var(--tt-border) 0 100%)", totalCents: 0 }
  }

  let cursor = 0
  const gradientParts: string[] = []
  const slices: ExpenseDonutSlice[] = positive.map((row, index) => {
    const percent = (row.totalCents / totalCents) * 100
    const start = cursor
    cursor += percent
    const color = DONUT_COLORS[index % DONUT_COLORS.length]
    gradientParts.push(`${color} ${start}% ${cursor}%`)
    return {
      key: row.key,
      label: row.label,
      totalCents: row.totalCents,
      percent,
    }
  })

  return {
    slices,
    gradient: `conic-gradient(${gradientParts.join(", ")})`,
    totalCents,
  }
}