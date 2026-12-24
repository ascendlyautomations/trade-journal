"use client"

import Link from "next/link"
import { useState, type ReactNode } from "react"
import ShowMoreLessButton from "@/app/components/ui/ShowMoreLessButton"
import {
  listExpansionControlVisible,
  visibleListSlice,
} from "@/lib/listExpansion"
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
import PropFirmSectionHeading from "@/app/components/propfirm/PropFirmSectionHeading"
import {
  PROP_FIRM_ACCOUNTS_SECTION_HELP,
  PROP_FIRM_DAILY_PERFORMANCE_HELP,
  PROP_FIRM_PORTFOLIO_OVERVIEW_HELP,
  PROP_FIRM_SPENDING_BY_FIRM_HELP,
} from "@/lib/propFirmAnalyticsSectionCopy"

type AccountRow = {
  id: string | number
  name?: string | null
  account_size?: unknown
  account_number?: string | null
  mode?: string | null
}

type PropFirmPortfolioViewProps = {
  accounts: AccountRow[]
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
  expenseAnalytics,
  expenseLoading,
  onSelectAccount,
  dailySection,
}: PropFirmPortfolioViewProps) {
  const [accountsExpanded, setAccountsExpanded] = useState(false)
  const accountsCollapsedLimit = 5
  const visibleAccounts = visibleListSlice(
    accounts,
    accountsExpanded,
    accountsCollapsedLimit
  )
  const showAccountsToggle = listExpansionControlVisible(
    accounts.length,
    accountsCollapsedLimit
  )

  const lifecycle: PropFirmAccountLifecycleCounts = countPropFirmAccountModes(accounts)
  const roi = expenseAnalytics
    ? buildPropFirmPortfolioRoi(expenseAnalytics)
    : null

  return (
    <div className="tt-propfirm-desktop tt-propfirm-v2-stack">
      <section className="tt-propfirm-v2-card p-4">
        <PropFirmSectionHeading
          title="Portfolio overview"
          help={PROP_FIRM_PORTFOLIO_OVERVIEW_HELP}
          trailing={
            <div className="tt-propfirm-v2-link-row">
              <Link href="/prop-firm-expenses" className="tt-propfirm-v2-workflow-link">
                Expense tracker
              </Link>
              <Link href="/settings#trading-accounts" className="tt-propfirm-v2-workflow-link">
                Manage accounts
              </Link>
            </div>
          }
          className="mb-3"
        />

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

      <div className="tt-propfirm-v2-portfolio-split">
        <section className="tt-propfirm-v2-card flex min-h-0 flex-col overflow-hidden p-0">
          <div className="border-b border-[var(--tt-border)] px-4 py-3">
            <PropFirmSectionHeading
              title="Accounts"
              help={PROP_FIRM_ACCOUNTS_SECTION_HELP}
            />
          </div>
          <div className="min-h-0">
            <table className="w-full min-w-0 text-left text-sm">
              <thead className="bg-[var(--tt-surface)] text-xs text-[var(--tt-text-muted)]">
                <tr>
                  <th className="px-4 py-2 font-medium">Account</th>
                  <th className="hidden px-4 py-2 font-medium sm:table-cell">Phase</th>
                  <th className="px-4 py-2 text-right font-medium"> </th>
                </tr>
              </thead>
              <tbody>
                {visibleAccounts.map((account) => {
                  const label = formatTradingAccountSelectorLabel({
                    name: account.name,
                    account_number: account.account_number,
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
            {showAccountsToggle ? (
              <div className="border-t border-[var(--tt-border)] px-4 py-2.5">
                <ShowMoreLessButton
                  expanded={accountsExpanded}
                  onToggle={() => setAccountsExpanded((open) => !open)}
                />
              </div>
            ) : null}
          </div>
        </section>

        {dailySection}
      </div>

      {expenseAnalytics && expenseAnalytics.byFirm.length > 0 ? (
        <section className="tt-propfirm-v2-card p-4">
          <PropFirmSectionHeading
            title="Spending by firm"
            help={PROP_FIRM_SPENDING_BY_FIRM_HELP}
            className="mb-3"
          />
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

export { PROP_FIRM_DAILY_PERFORMANCE_HELP }