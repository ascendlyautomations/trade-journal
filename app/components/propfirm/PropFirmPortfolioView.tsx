"use client"

import Link from "next/link"
import type { ReactNode } from "react"
import {
  formatTradingAccountSelectorLabel,
} from "@/lib/tradeAccountDisplay"
import {
  isEvalPropfirmAccount,
  isFundedPropfirmAccount,
} from "@/lib/propfirmPayoutCycles"
import type { PropFirmExpenseAnalytics } from "@/lib/propFirmExpenses"
import {
  buildPropFirmPortfolioRoi,
  countPropFirmAccountModes,
  formatPortfolioUsdFromCents,
  type PropFirmAccountLifecycleCounts,
} from "@/lib/propFirmPortfolioAnalytics"
import { PropFirmDesktopHeader } from "./PropFirmDesktopView"

type AccountRow = {
  id: string | number
  name?: string | null
  account_size?: unknown
  account_number?: string | null
  mode?: string | null
}

type PropFirmPortfolioViewProps = {
  accounts: AccountRow[]
  selector: ReactNode
  actions: ReactNode
  expenseAnalytics: PropFirmExpenseAnalytics | null
  expenseLoading: boolean
  onSelectAccount: (accountId: string) => void
  dailySection: ReactNode
}

function phaseLabel(mode: string | null | undefined): string {
  if (isFundedPropfirmAccount(mode)) return "Funded"
  if (isEvalPropfirmAccount(mode)) return "Eval"
  return "Prop firm"
}

export default function PropFirmPortfolioView({
  accounts,
  selector,
  actions,
  expenseAnalytics,
  expenseLoading,
  onSelectAccount,
  dailySection,
}: PropFirmPortfolioViewProps) {
  const lifecycle: PropFirmAccountLifecycleCounts = countPropFirmAccountModes(accounts)
  const roi = expenseAnalytics
    ? buildPropFirmPortfolioRoi(expenseAnalytics)
    : null

  return (
    <div className="tt-propfirm-desktop tt-propfirm-v2-stack">
      <PropFirmDesktopHeader selector={selector} actions={actions} />

      <section className="tt-propfirm-v2-card p-4">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="tt-propfirm-v2-section-title">Portfolio overview</h2>
            <p className="tt-propfirm-v2-muted mt-1 text-sm">
              Prop firm business profitability uses recorded payouts and expenses — not trading P&amp;L alone.
            </p>
          </div>
          <div className="tt-propfirm-v2-link-row">
            <Link href="/withdrawals" className="tt-propfirm-v2-workflow-link">
              Payouts
            </Link>
            <Link href="/prop-firm-expenses" className="tt-propfirm-v2-workflow-link">
              Expense tracker
            </Link>
            <Link href="/settings#trading-accounts" className="tt-propfirm-v2-workflow-link">
              Manage accounts
            </Link>
          </div>
        </div>

        <div className="tt-propfirm-v2-kpi-grid">
          <Kpi
            label="Accounts"
            value={String(lifecycle.total)}
            detail={`${lifecycle.eval} eval · ${lifecycle.funded} funded`}
          />
          <Kpi
            label="Recorded payouts"
            value={
              expenseAnalytics
                ? formatPortfolioUsdFromCents(expenseAnalytics.totalPayoutsCents)
                : expenseLoading
                  ? "…"
                  : "—"
            }
            detail="From funded cycles and tracker"
          />
          <Kpi
            label="Total expenses"
            value={
              expenseAnalytics
                ? formatPortfolioUsdFromCents(expenseAnalytics.totalSpentCents)
                : expenseLoading
                  ? "…"
                  : "—"
            }
            detail="Eval fees, resets, tools, etc."
          />
          <Kpi
            label="Net / ROI"
            value={
              expenseAnalytics
                ? formatPortfolioUsdFromCents(expenseAnalytics.netProfitCents)
                : expenseLoading
                  ? "…"
                  : "—"
            }
            detail={roi?.roiLabel ? `ROI ${roi.roiLabel}` : "ROI unavailable without expenses"}
            tone={
              expenseAnalytics && expenseAnalytics.netProfitCents > 0
                ? "positive"
                : expenseAnalytics && expenseAnalytics.netProfitCents < 0
                  ? "negative"
                  : undefined
            }
          />
        </div>
      </section>

      <section className="tt-propfirm-v2-card overflow-hidden p-0">
        <div className="border-b border-[var(--tt-border)] px-4 py-3">
          <h2 className="tt-propfirm-v2-section-title">Accounts</h2>
          <p className="tt-propfirm-v2-muted mt-1 text-xs">
            Select an account for rule progress, drawdown room, and payout workflows.
          </p>
        </div>
        <div className="max-h-80 overflow-y-auto">
          <table className="w-full min-w-0 text-left text-sm">
            <thead className="sticky top-0 bg-[var(--tt-surface)] text-xs text-[var(--tt-text-muted)]">
              <tr>
                <th className="px-4 py-2 font-medium">Account</th>
                <th className="hidden px-4 py-2 font-medium sm:table-cell">Phase</th>
                <th className="px-4 py-2 text-right font-medium"> </th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => {
                const label = formatTradingAccountSelectorLabel({
                  name: account.name,
                  account_size: account.account_size as string | null | undefined,
                  account_number: account.account_number,
                  mode: account.mode,
                })
                return (
                  <tr
                    key={String(account.id)}
                    className="border-t border-[var(--tt-border)]"
                  >
                    <td className="max-w-0 truncate px-4 py-2.5 font-medium text-[var(--tt-text)]">
                      {label}
                    </td>
                    <td className="hidden px-4 py-2.5 sm:table-cell text-[var(--tt-text-muted)]">
                      {phaseLabel(account.mode)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectAccount(String(account.id))}
                        className="text-xs font-semibold text-[var(--tt-accent,var(--tt-text))] hover:underline"
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {expenseAnalytics && expenseAnalytics.byFirm.length > 0 ? (
        <section className="tt-propfirm-v2-card p-4">
          <h2 className="tt-propfirm-v2-section-title">Spending by firm</h2>
          <p className="tt-propfirm-v2-muted mb-3 mt-1 text-xs">
            From expense tracker records (calendar year expansion). Full comparisons live on Expense Tracker.
          </p>
          <ul className="space-y-2">
            {expenseAnalytics.byFirm.slice(0, 6).map((row) => (
              <li
                key={row.key}
                className="flex items-center justify-between gap-3 border-b border-[var(--tt-border)] pb-2 text-sm last:border-0"
              >
                <span className="truncate text-[var(--tt-text)]">{row.label || "Prop firm"}</span>
                <span className="shrink-0 font-semibold tabular-nums text-[var(--tt-text)]">
                  {formatPortfolioUsdFromCents(row.totalCents)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {dailySection}
    </div>
  )
}

function Kpi({
  label,
  value,
  detail,
  tone,
}: {
  label: string
  value: string
  detail: string
  tone?: "positive" | "negative"
}) {
  const valueClass =
    tone === "positive"
      ? "tt-propfirm-v2-positive"
      : tone === "negative"
        ? "tt-propfirm-v2-negative"
        : "tt-propfirm-v2-value"

  return (
    <div className="tt-propfirm-v2-card tt-propfirm-v2-kpi min-w-0">
      <p className="tt-propfirm-v2-label">{label}</p>
      <p className={`mt-1 text-lg ${valueClass}`}>{value}</p>
      <p className="tt-propfirm-v2-muted mt-0.5 text-[11px] leading-snug">{detail}</p>
    </div>
  )
}