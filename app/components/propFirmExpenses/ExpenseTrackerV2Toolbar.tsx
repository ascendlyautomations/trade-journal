"use client"

import { Plus } from "lucide-react"
import HelpHint from "@/app/components/ui/HelpHint"

const TOOLBAR_ACTION = "tt-expense-v2-btn-primary tt-expense-v2-toolbar-action"

const EXPENSE_TRACKER_HELP =
  "Totals use your selected tax year. Income includes recorded trading withdrawals and manual business income. Expenses include prop firm, business, and tool costs you enter here."

type Props = {
  year: number
  years: readonly number[]
  onYearChange: (year: number) => void
  onAddIncome: () => void
  onAddExpense: () => void
}

export default function ExpenseTrackerV2Toolbar({
  year,
  years,
  onYearChange,
  onAddIncome,
  onAddExpense,
}: Props) {
  return (
    <div className="tt-expense-v2-filter-bar-root" data-testid="expenseTracker.toolbar">
      <div
        className="tt-trades-v2-filter-bar tt-dash-v2-filter-toolbar relative z-50 flex w-full max-w-full flex-wrap items-center justify-center gap-2 overflow-visible px-2 py-3"
        style={{ ["--tt-control-height" as string]: "34px" }}
        role="toolbar"
        aria-label="Expense tracker"
      >
        <label className="flex shrink-0 items-center gap-2 text-xs font-medium text-[var(--tt-text-secondary)]">
          Tax year
          <select
            value={year}
            onChange={(event) => onYearChange(Number(event.target.value))}
            className="tt-expense-v2-toolbar-select h-[34px] min-h-[34px] max-h-[34px] rounded-md border border-[var(--tt-border)] bg-[var(--tt-surface-nested)] px-2 text-sm text-[var(--tt-text)]"
            aria-label="Tax year"
          >
            {years.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={onAddIncome}
          className={TOOLBAR_ACTION}
          data-tt-tour-target="expenseTrackerIncome"
        >
          <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
          Add income
        </button>
        <button
          type="button"
          onClick={onAddExpense}
          className={TOOLBAR_ACTION}
          data-tt-tour-target="expenseTrackerAdd"
        >
          <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
          Add expense
        </button>
        <HelpHint body={EXPENSE_TRACKER_HELP} className="shrink-0" />
      </div>
    </div>
  )
}