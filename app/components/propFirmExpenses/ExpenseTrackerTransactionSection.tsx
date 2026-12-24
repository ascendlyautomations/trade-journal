"use client"

import { useState } from "react"
import EmptyState from "@/app/components/ui/EmptyState"
import ShowMoreLessButton from "@/app/components/ui/ShowMoreLessButton"
import {
  listExpansionControlVisible,
  visibleListSlice,
} from "@/lib/listExpansion"
import { buildExpenseHistoryLineMeta } from "@/lib/expenseTrackerPresentation"
import {
  EXPENSE_TRACKER_KINDS,
  formatCents,
  PROP_FIRM_EXPENSE_TYPES,
  type PropFirmExpenseRecord,
} from "@/lib/propFirmExpenses"
import { incomeHistorySubtitle, type TrackerIncomeRecord } from "@/lib/trackerIncome"

export type ExpenseTrackerTxTab = "all" | "income" | "expenses"

type Props = {
  tab: ExpenseTrackerTxTab
  onTabChange: (tab: ExpenseTrackerTxTab) => void
  incomeHistory: readonly TrackerIncomeRecord[]
  filteredExpenses: readonly PropFirmExpenseRecord[]
  totalExpensesCount: number
  accountNames: ReadonlyMap<string, string>
  kind: string
  onKindChange: (value: string) => void
  project: string
  onProjectChange: (value: string) => void
  firm: string
  onFirmChange: (value: string) => void
  category: string
  onCategoryChange: (value: string) => void
  from: string
  onFromChange: (value: string) => void
  to: string
  onToChange: (value: string) => void
  projects: ReadonlyArray<readonly [string, string]>
  firms: ReadonlyArray<readonly [string, string]>
  categories: readonly string[]
  onIncomeRowClick: (row: TrackerIncomeRecord) => void
  onExpenseRowClick: (expense: PropFirmExpenseRecord) => void
}

export default function ExpenseTrackerTransactionSection({
  tab,
  onTabChange,
  incomeHistory,
  filteredExpenses,
  totalExpensesCount,
  accountNames,
  kind,
  onKindChange,
  project,
  onProjectChange,
  firm,
  onFirmChange,
  category,
  onCategoryChange,
  from,
  onFromChange,
  to,
  onToChange,
  projects,
  firms,
  categories,
  onIncomeRowClick,
  onExpenseRowClick,
}: Props) {
  const [txExpanded, setTxExpanded] = useState(false)
  const txCollapsedLimit = 5
  const showExpenseFilters = tab === "all" || tab === "expenses"

  type UnifiedRow =
    | { type: "income"; sortKey: string; row: TrackerIncomeRecord }
    | { type: "expense"; sortKey: string; expense: PropFirmExpenseRecord }

  const unified: UnifiedRow[] = []
  if (tab === "all" || tab === "income") {
    for (const row of incomeHistory) {
      unified.push({
        type: "income",
        sortKey: `${row.dateReceived}:${row.id}`,
        row,
      })
    }
  }
  if (tab === "all" || tab === "expenses") {
    for (const expense of filteredExpenses) {
      unified.push({
        type: "expense",
        sortKey: `${expense.datePaid}:${expense.id}`,
        expense,
      })
    }
  }
  unified.sort((a, b) => b.sortKey.localeCompare(a.sortKey))

  const visibleUnified = visibleListSlice(unified, txExpanded, txCollapsedLimit)
  const showTxToggle = listExpansionControlVisible(unified.length, txCollapsedLimit)

  const emptyTitle =
    tab === "income"
      ? "No income yet"
      : tab === "expenses"
        ? totalExpensesCount === 0
          ? "No expenses yet"
          : "No expenses in this view"
        : incomeHistory.length === 0 && filteredExpenses.length === 0
          ? "No transactions yet"
          : "No transactions in this view"

  const emptyDescription =
    tab === "income"
      ? "Withdrawals you already recorded show up here. Add business income for money a project receives."
      : "Add a prop firm fee, business cost, or trading tool."

  return (
    <section className="tt-expense-v2-card min-w-0" aria-label="Transactions">
      <div className="tt-expense-v2-card-pad border-b border-[var(--tt-border-subtle)]">
        <h2 className="tt-expense-v2-card-title mb-3">Transactions</h2>
        <div className="tt-expense-v2-segmented" role="tablist" aria-label="Transaction filter">
          {(
            [
              ["all", "All transactions"],
              ["income", "Income"],
              ["expenses", "Expenses"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              className={tab === value ? "tt-expense-v2-segment tt-expense-v2-segment--active" : "tt-expense-v2-segment"}
              onClick={() => onTabChange(value)}
            >
              {label}
            </button>
          ))}
        </div>
        {showExpenseFilters ? (
          <div className="tt-expense-v2-tx-filters mt-3">
            <select
              value={kind}
              onChange={(event) => onKindChange(event.target.value)}
              className="tt-expense-v2-select"
              aria-label="Filter by expense type"
            >
              <option value="all">All types</option>
              {EXPENSE_TRACKER_KINDS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <select
              value={project}
              onChange={(event) => onProjectChange(event.target.value)}
              className="tt-expense-v2-select tt-expense-v2-select--projects"
              aria-label="Filter by business or project"
            >
              <option value="all">All projects</option>
              {projects.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={firm}
              onChange={(event) => onFirmChange(event.target.value)}
              className="tt-expense-v2-select"
              aria-label="Filter by name"
            >
              <option value="all">All names</option>
              {firms.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={category}
              onChange={(event) => onCategoryChange(event.target.value)}
              className="tt-expense-v2-select"
              aria-label="Filter by category"
            >
              <option value="all">All categories</option>
              {PROP_FIRM_EXPENSE_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  Prop firm · {type.label}
                </option>
              ))}
              {categories.map((name) => (
                <option key={name} value={`custom:${name.toLowerCase()}`}>
                  {name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={from}
              onChange={(event) => onFromChange(event.target.value)}
              className="tt-expense-v2-input"
              aria-label="From date"
            />
            <input
              type="date"
              value={to}
              onChange={(event) => onToChange(event.target.value)}
              className="tt-expense-v2-input"
              aria-label="To date"
            />
          </div>
        ) : null}
      </div>

      {unified.length === 0 ? (
        <div className="tt-expense-v2-card-pad">
          <EmptyState title={emptyTitle} description={emptyDescription} />
        </div>
      ) : (
        <>
          <div className="tt-expense-v2-tx-head hidden md:grid" aria-hidden>
            <span>Description</span>
            <span>Type</span>
            <span className="hidden lg:block">Account / project</span>
            <span>Date</span>
            <span className="text-right">Amount</span>
          </div>
          <ul className="tt-expense-v2-tx-table">
          {visibleUnified.map((item) =>
            item.type === "income" ? (
              <li key={`income:${item.row.id}`}>
                <button
                  type="button"
                  className="tt-expense-v2-tx-row"
                  onClick={() => onIncomeRowClick(item.row)}
                >
                  <span className="tt-expense-v2-tx-desc min-w-0">
                    <span className="tt-expense-v2-tx-primary">{item.row.name}</span>
                    <span className="tt-expense-v2-tx-meta">
                      Income · {incomeHistorySubtitle(item.row)}
                    </span>
                  </span>
                  <span className="tt-expense-v2-tx-type hidden md:block">Income</span>
                  <span className="tt-expense-v2-tx-account hidden lg:block">
                    {item.row.source === "withdrawal" ? "Trading withdrawal" : "Business"}
                  </span>
                  <span className="tt-expense-v2-tx-date tabular-nums">{item.row.dateReceived}</span>
                  <span className="tt-expense-v2-tx-amount tt-expense-v2-tx-amount--income">
                    {formatCents(item.row.amountCents)}
                  </span>
                </button>
              </li>
            ) : (
              <li key={`expense:${item.expense.id}`}>
                <button
                  type="button"
                  className="tt-expense-v2-tx-row"
                  onClick={() => onExpenseRowClick(item.expense)}
                >
                  {(() => {
                    const meta = buildExpenseHistoryLineMeta(
                      item.expense,
                      item.expense.accountId
                        ? accountNames.get(item.expense.accountId)
                        : undefined
                    )
                    return (
                      <>
                        <span className="tt-expense-v2-tx-desc min-w-0">
                          <span className="tt-expense-v2-tx-primary">{meta.primary}</span>
                          <span className="tt-expense-v2-tx-meta">{meta.secondary}</span>
                        </span>
                        <span className="tt-expense-v2-tx-type hidden md:block truncate">
                          Expense
                        </span>
                        <span className="tt-expense-v2-tx-account hidden lg:block truncate">
                          {item.expense.projectLabel?.trim() ||
                            (item.expense.accountId
                              ? accountNames.get(item.expense.accountId) ?? "Linked account"
                              : "—")}
                        </span>
                        <span className="tt-expense-v2-tx-date tabular-nums">
                          {item.expense.datePaid}
                        </span>
                        <span className="tt-expense-v2-tx-amount">{formatCents(meta.amountCents)}</span>
                      </>
                    )
                  })()}
                </button>
              </li>
            )
          )}
          </ul>
          {showTxToggle ? (
            <div className="tt-expense-v2-card-pad border-t border-[var(--tt-border-subtle)]">
              <ShowMoreLessButton
                expanded={txExpanded}
                onToggle={() => setTxExpanded((open) => !open)}
              />
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}