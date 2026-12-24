"use client"

import { useState } from "react"
import HelpHint from "@/app/components/ui/HelpHint"
import ShowMoreLessButton from "@/app/components/ui/ShowMoreLessButton"
import {
  listExpansionControlVisible,
  visibleListSlice,
} from "@/lib/listExpansion"
import { expenseTrackerBarHeight } from "@/lib/expenseTrackerPresentation"
import { formatCents } from "@/lib/propFirmExpenses"
import {
  parseTaxReservePercent,
  TAX_RESERVE_PRESETS,
  UNASSIGNED_FIRM_KEY,
  type PropFirmYearOverview,
} from "@/lib/propFirmExpenseOverview"

const PROP_FIRM_HELP =
  "Prop firm profitability uses prop-firm expenses and attributed trading payouts only — not total business income or non-prop expenses."

const TAX_RESERVE_HELP =
  "Estimated reserve applies your selected percentage to Expense Tracker net income for the tax year (all tracked withdrawals, business income, and expenses). This is a budgeting estimate, not tax advice or a tax liability."

type BreakdownRow = { key: string; label: string; totalCents: number }

export type ExpenseTrackerSpendingBreakdown = {
  byKind: BreakdownRow[]
  byCategory: BreakdownRow[]
  byProject: BreakdownRow[]
}

export function ExpenseTrackerBreakdownSection({
  spending,
}: {
  spending: ExpenseTrackerSpendingBreakdown
}) {
  return (
    <div className="tt-expense-v2-breakdown-grid">
      <BreakdownCard title="Expense breakdown by type" rows={spending.byKind} empty="No spending yet." />
      <BreakdownCard title="By category" rows={spending.byCategory} empty="No categories yet." />
      <BreakdownCard
        title="Business / project"
        rows={spending.byProject}
        empty="No projects yet."
      />
    </div>
  )
}

export function ExpenseTrackerPropFirmSection({
  overview,
  year,
  chartMax,
  onExport,
}: {
  overview: PropFirmYearOverview
  year: number
  chartMax: number
  onExport: () => void
}) {
  const mostProfitable = overview.firms.find((firm) => firm.key === overview.mostProfitableFirmKey)

  return (
      <section
        id="prop-firm"
        className="tt-expense-v2-card tt-expense-v2-card-pad scroll-mt-24 min-w-0"
        data-tt-tour-target="expenseTrackerAnalytics"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="tt-expense-v2-card-title">Prop firm profitability</h2>
              <HelpHint body={PROP_FIRM_HELP} className="shrink-0" />
            </div>
            <p className="mt-1 text-sm text-[var(--tt-text-secondary)]">
              Payouts {formatCents(overview.payoutCents)} · Prop firm expenses{" "}
              {formatCents(overview.expenseCents)} · Net {formatCents(overview.netCents)}
            </p>
          </div>
          <button type="button" onClick={onExport} className="tt-expense-v2-btn-secondary shrink-0" data-tt-tour-target="expenseTrackerExport">
            Download CSV
          </button>
        </div>

        {mostProfitable ? (
          <p className="mt-3 text-sm font-medium text-[var(--tt-positive)]">
            Most profitable: {mostProfitable.label}
          </p>
        ) : (
          <p className="mt-3 text-sm text-[var(--tt-text-secondary)]">
            No firm is attributed for {year} yet.
          </p>
        )}

        {overview.firms.length === 0 ? (
          <p className="tt-expense-v2-muted mt-3">No prop firm spending or payouts in {year}.</p>
        ) : (
          <ul className="tt-expense-v2-firm-list mt-3">
            {overview.firms.map((firmRow) => (
              <li
                key={firmRow.key}
                className={
                  firmRow.key === overview.mostProfitableFirmKey
                    ? "tt-expense-v2-firm-row tt-expense-v2-firm-highlight"
                    : "tt-expense-v2-firm-row"
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium text-[var(--tt-text)]">{firmRow.label}</p>
                  <p
                    className={`shrink-0 tabular-nums text-sm font-semibold ${
                      firmRow.netCents > 0
                        ? "text-[var(--tt-positive)]"
                        : firmRow.netCents < 0
                          ? "text-[var(--tt-negative)]"
                          : "text-[var(--tt-text)]"
                    }`}
                  >
                    {formatCents(firmRow.netCents)} net
                  </p>
                </div>
                <p className="mt-1 text-xs text-[var(--tt-text-secondary)]">
                  Spent {formatCents(firmRow.spentCents)} · Payouts {formatCents(firmRow.payoutCents)}
                </p>
                {firmRow.key === UNASSIGNED_FIRM_KEY ? (
                  <p className="mt-1 text-xs text-[var(--tt-text-muted)]">
                    Payouts not tied to one recorded prop firm.
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 border-t border-[var(--tt-border-subtle)] pt-4">
          <h3 className="text-sm font-semibold text-[var(--tt-text)]">Prop firm payouts vs expenses</h3>
          <p className="mt-0.5 text-xs text-[var(--tt-text-secondary)]">
            Monthly prop-firm payouts compared to prop-firm expenses only.
          </p>
          <p className="tt-expense-v2-chart-legend mt-2">
            <span className="tt-expense-v2-chart-legend-payout">Payouts</span>
            <span className="mx-1.5 text-[var(--tt-text-disabled)]">·</span>
            <span className="tt-expense-v2-chart-legend-expense">Expenses</span>
          </p>
          <div className="tt-expense-v2-monthly-chart tt-expense-v2-monthly-chart--compact mt-3">
            {overview.months.map((month) => (
              <div key={month.monthKey} className="tt-expense-v2-monthly-chart-col">
                <div className="tt-expense-v2-monthly-chart-bars">
                  <div
                    className="tt-expense-v2-bar-payout"
                    style={{ height: expenseTrackerBarHeight(month.payoutCents, chartMax) }}
                    title={`${month.label} payouts: ${formatCents(month.payoutCents)}`}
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
        </div>
      </section>
  )
}

export function ExpenseTrackerTaxSection({
  overview,
  trackerNetIncomeCents,
  reserveCents,
  reserveMode,
  reservePercent,
  customPercent,
  reserveError,
  onReservePreset,
  onReserveCustomMode,
  onCustomPercentChange,
}: {
  overview: PropFirmYearOverview
  trackerNetIncomeCents: number
  reserveCents: number
  reserveMode: "preset" | "custom"
  reservePercent: number
  customPercent: string
  reserveError: string | null
  onReservePreset: (preset: number) => void
  onReserveCustomMode: () => void
  onCustomPercentChange: (value: string, parsedPercent: number | null) => void
}) {
  return (
    <div className="tt-expense-v2-tax-grid">
      <MotionTaxCard
        reserveCents={reserveCents}
        trackerNetIncomeCents={trackerNetIncomeCents}
        reserveMode={reserveMode}
        reservePercent={reservePercent}
        customPercent={customPercent}
        reserveError={reserveError}
        onReservePreset={onReservePreset}
        onReserveCustomMode={onReserveCustomMode}
        onCustomPercentChange={onCustomPercentChange}
      />
      <MotionDeductibleCard cents={overview.deductibleEstimateCents} />
    </div>
  )
}

function BreakdownCard({
  title,
  rows,
  empty,
}: {
  title: string
  rows: BreakdownRow[]
  empty: string
}) {
  const [expanded, setExpanded] = useState(false)
  const collapsedLimit = 5
  const visibleRows = visibleListSlice(rows, expanded, collapsedLimit)
  const showToggle = listExpansionControlVisible(rows.length, collapsedLimit)
  const max = Math.max(...rows.map((row) => row.totalCents), 1)
  return (
    <div className="tt-expense-v2-card tt-expense-v2-card-pad min-w-0">
      <h3 className="tt-expense-v2-card-title mb-2">{title}</h3>
      {rows.length === 0 ? (
        <p className="tt-expense-v2-muted text-sm">{empty}</p>
      ) : (
        <ul className="space-y-3">
          {visibleRows.map((row) => (
            <li key={row.key}>
              <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                <span className="truncate text-[var(--tt-text)]">{row.label}</span>
                <span className="shrink-0 tabular-nums text-[var(--tt-text-secondary)]">
                  {formatCents(row.totalCents)}
                </span>
              </div>
              <div className="tt-expense-v2-breakdown-bar">
                <div
                  className="tt-expense-v2-breakdown-bar-fill"
                  style={{ width: `${(row.totalCents / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {showToggle ? (
        <div className="mt-3 border-t border-[var(--tt-border-subtle)] pt-2">
          <ShowMoreLessButton
            expanded={expanded}
            onToggle={() => setExpanded((open) => !open)}
          />
        </div>
      ) : null}
    </div>
  )
}

function MotionTaxCard(props: {
  reserveCents: number
  trackerNetIncomeCents: number
  reserveMode: "preset" | "custom"
  reservePercent: number
  customPercent: string
  reserveError: string | null
  onReservePreset: (preset: number) => void
  onReserveCustomMode: () => void
  onCustomPercentChange: (value: string, parsedPercent: number | null) => void
}) {
  return (
    <div className="tt-expense-v2-card tt-expense-v2-card-pad min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="tt-expense-v2-card-title">Estimated tax reserve</h3>
        <HelpHint body={TAX_RESERVE_HELP} className="shrink-0" />
      </div>
      <p className="mt-2 text-xl font-semibold tabular-nums text-[var(--tt-text)]">
        {formatCents(props.reserveCents)}
      </p>
      <p className="mt-1 text-xs text-[var(--tt-text-secondary)]">
        Based on {formatCents(props.trackerNetIncomeCents)} net income ×{" "}
        {props.reserveMode === "custom"
          ? `${props.customPercent.trim() || "—"}%`
          : `${props.reservePercent}%`}{" "}
        reserve — estimate only, not tax advice
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {TAX_RESERVE_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => props.onReservePreset(preset)}
            className={`tt-expense-v2-chip ${
              props.reserveMode === "preset" && props.reservePercent === preset
                ? "tt-expense-v2-chip--active"
                : ""
            }`}
          >
            {preset}%
          </button>
        ))}
        <button
          type="button"
          onClick={props.onReserveCustomMode}
          className={`tt-expense-v2-chip ${
            props.reserveMode === "custom" ? "tt-expense-v2-chip--active" : ""
          }`}
        >
          Custom
        </button>
      </div>
      {props.reserveMode === "custom" ? (
        <label className="mt-2 block text-xs text-[var(--tt-text-secondary)]">
          Custom percentage
          <input
            inputMode="decimal"
            value={props.customPercent}
            onChange={(event) => {
              const next = event.target.value
              props.onCustomPercentChange(next, parseTaxReservePercent(next))
            }}
            placeholder="22.5"
            className="tt-expense-v2-input mt-1 w-28"
            aria-label="Custom tax reserve percentage"
          />
        </label>
      ) : null}
      {props.reserveError ? (
        <p className="mt-2 text-sm text-[var(--tt-negative)]">{props.reserveError}</p>
      ) : null}
    </div>
  )
}

function MotionDeductibleCard({ cents }: { cents: number }) {
  return (
    <div className="tt-expense-v2-card tt-expense-v2-card-pad min-w-0">
      <h3 className="tt-expense-v2-card-title">Potential tax-deductible expenses</h3>
      <p className="mt-2 text-xl font-semibold tabular-nums text-[var(--tt-text)]">
        {formatCents(cents)}
      </p>
      <p className="mt-1 text-xs text-[var(--tt-text-secondary)]">Unverified estimate — not tax advice</p>
    </div>
  )
}