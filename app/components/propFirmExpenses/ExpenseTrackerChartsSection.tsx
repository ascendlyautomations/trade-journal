"use client"

import type { ReactNode } from "react"
import HelpHint from "@/app/components/ui/HelpHint"
import {
  buildExpenseCategoryDonut,
  expenseTrackerBarHeight,
  type MonthlyIncomeExpensePoint,
} from "@/lib/expenseTrackerPresentation"
import { formatCents } from "@/lib/propFirmExpenses"

const MONTHLY_CHART_HELP =
  "All income in the tax year: trading withdrawals plus manual business income. All expenses: every expense row in the tracker for the year (prop firm, business, tools). This is not limited to prop-firm payouts only."

const CATEGORY_CHART_HELP =
  "Share of tax-year expenses by category (prop firm types and custom business categories). Filtered transaction views do not change this chart."

const DONUT_SWATCH = [
  "var(--tt-accent)",
  "var(--tt-positive)",
  "color-mix(in srgb, var(--tt-accent) 65%, var(--tt-positive))",
  "var(--tt-warning, #f59e0b)",
  "color-mix(in srgb, var(--tt-negative) 70%, var(--tt-accent))",
  "var(--tt-text-muted)",
] as const

type Props = {
  months: readonly MonthlyIncomeExpensePoint[]
  categoryRows: ReadonlyArray<{ key: string; label: string; totalCents: number }>
}

export default function ExpenseTrackerChartsSection({ months, categoryRows }: Props) {
  const chartMax = Math.max(
    ...months.flatMap((month) => [month.incomeCents, month.expenseCents]),
    1
  )
  const donut = buildExpenseCategoryDonut(categoryRows)

  return (
    <section className="tt-expense-v2-charts-grid" aria-label="Financial charts">
      <ChartCard title="Monthly income vs expenses" help={MONTHLY_CHART_HELP}>
        <p className="tt-expense-v2-chart-legend mb-3">
          <span className="tt-expense-v2-chart-legend-income">Income</span>
          <span className="mx-1.5 text-[var(--tt-text-disabled)]">·</span>
          <span className="tt-expense-v2-chart-legend-expense">Expenses</span>
        </p>
        <div className="tt-expense-v2-monthly-chart" role="img" aria-label="Monthly income and expenses">
          {months.map((month) => (
            <div key={month.monthKey} className="tt-expense-v2-monthly-chart-col">
              <div className="tt-expense-v2-monthly-chart-bars">
                <div
                  className="tt-expense-v2-bar-income"
                  style={{ height: expenseTrackerBarHeight(month.incomeCents, chartMax) }}
                  title={`${month.label} income: ${formatCents(month.incomeCents)}`}
                />
                <div
                  className="tt-expense-v2-bar-expense"
                  style={{ height: expenseTrackerBarHeight(month.expenseCents, chartMax) }}
                  title={`${month.label} expenses: ${formatCents(month.expenseCents)}`}
                />
              </div>
              <span className="tt-expense-v2-monthly-chart-label">{month.label}</span>
            </div>
          ))}
        </div>
      </ChartCard>

      <ChartCard title="Expense categories" help={CATEGORY_CHART_HELP}>
        {donut.slices.length === 0 ? (
          <p className="tt-expense-v2-muted text-sm">No expenses in this tax year yet.</p>
        ) : (
          <div className="tt-expense-v2-donut-layout">
            <div
              className="tt-expense-v2-donut"
              style={{ background: donut.gradient }}
              role="img"
              aria-label="Expense category breakdown"
            >
              <div className="tt-expense-v2-donut-hole">
                <span className="tt-expense-v2-donut-total-label">Total</span>
                <span className="tt-expense-v2-donut-total-value">{formatCents(donut.totalCents)}</span>
              </div>
            </div>
            <ul className="tt-expense-v2-donut-legend">
              {donut.slices.map((slice, index) => (
                <li key={slice.key} className="tt-expense-v2-donut-legend-row">
                  <span
                    className="tt-expense-v2-donut-swatch"
                    style={{ background: DONUT_SWATCH[index % DONUT_SWATCH.length] }}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate text-sm text-[var(--tt-text)]">
                    {slice.label}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-[var(--tt-text-secondary)]">
                    {formatCents(slice.totalCents)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </ChartCard>
    </section>
  )
}

function ChartCard({
  title,
  help,
  children,
}: {
  title: string
  help: string
  children: ReactNode
}) {
  return (
    <div className="tt-expense-v2-card tt-expense-v2-card-pad min-w-0">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="tt-expense-v2-card-title">{title}</h2>
        <HelpHint body={help} className="shrink-0" />
      </div>
      {children}
    </div>
  )
}