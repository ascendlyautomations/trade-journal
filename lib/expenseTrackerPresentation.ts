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