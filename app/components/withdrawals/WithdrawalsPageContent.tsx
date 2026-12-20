"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import EmptyState from "@/app/components/ui/EmptyState"
import TradeAccountPicker from "@/app/components/TradeAccountPicker"
import WithdrawalHistoryRow from "@/app/components/withdrawals/WithdrawalHistoryRow"
import WithdrawalsCalendar from "@/app/components/withdrawals/WithdrawalsCalendar"
import WithdrawalsEquityCurve from "@/app/components/withdrawals/WithdrawalsEquityCurve"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import { CREATE_ROUTE } from "@/lib/createRoutes"
import { formatCurrency } from "@/lib/formatCurrency"
import {
  filterLiveWithdrawals,
  filterPropPayouts,
  payoutHistorySummary,
} from "@/lib/payoutHistory"
import { useWithdrawalsHistory } from "@/lib/useWithdrawalsHistory"
import { useUserProfile } from "@/lib/useUserProfile"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import {
  buildCumulativeWithdrawalChartPoints,
  buildWithdrawalsAccountFilterOptions,
  filterPayoutHistoryByAccountFilter,
  filterPayoutHistoryBySelectedDate,
  groupWithdrawalsByDateKey,
} from "@/lib/withdrawalsPresentation"

export default function WithdrawalsPageContent() {
  useScrollPageTopOnMount()
  const router = useRouter()
  const { user, loading: profileLoading } = useUserProfile()
  const { loading, error, loadWarnings, items, accounts, accountsById, refresh } =
    useWithdrawalsHistory(user?.id)

  const [accountFilter, setAccountFilter] = useState("all")
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null)

  const accountOptions = useMemo(
    () => buildWithdrawalsAccountFilterOptions(accounts),
    [accounts]
  )

  const filteredByAccount = useMemo(
    () => filterPayoutHistoryByAccountFilter(items, accountFilter),
    [items, accountFilter]
  )

  const filteredItems = useMemo(
    () => filterPayoutHistoryBySelectedDate(filteredByAccount, selectedDateKey),
    [filteredByAccount, selectedDateKey]
  )

  const summary = useMemo(
    () => payoutHistorySummary(filteredByAccount),
    [filteredByAccount]
  )

  const averagePayout =
    summary.count > 0 ? summary.total / summary.count : null

  const chartPoints = useMemo(
    () => buildCumulativeWithdrawalChartPoints(filteredByAccount),
    [filteredByAccount]
  )

  const byDate = useMemo(
    () => groupWithdrawalsByDateKey(filteredByAccount),
    [filteredByAccount]
  )

  const liveItems = useMemo(
    () => filterLiveWithdrawals(filteredItems, accountsById),
    [filteredItems, accountsById]
  )
  const propItems = useMemo(
    () => filterPropPayouts(filteredItems, accountsById),
    [filteredItems, accountsById]
  )

  if (!profileLoading && !user) {
    router.replace("/login")
    return null
  }

  const showInitialLoading =
    (profileLoading || loading) && items.length === 0 && !error

  const historySplit =
    liveItems.length > 0 && propItems.length > 0 ? "split" : "single"

  return (
    <div
      data-tt-withdrawals-v2
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className={`tt-withdrawals-v2-page max-md:px-3 ${AUTH_PAGE_CONTAINER_CLASS}`}
    >
      <div className="tt-withdrawals-v2-stack">
        <header className="tt-withdrawals-v2-toolbar">
          <div className="min-w-0 flex-1">
            <h1
              className="tt-withdrawals-v2-title lg:sr-only"
              data-tt-tour-target="payoutsHistory"
            >
              Trading payouts
            </h1>
            <p className="tt-withdrawals-v2-subtitle max-md:sr-only">
              Live ledger withdrawals and funded prop-firm payout cycles.
              Affiliate commissions are on{" "}
              <Link href="/payouts" className="tt-withdrawals-v2-link">
                Affiliate Payouts
              </Link>
              .
            </p>
          </div>
          <Link
            href={CREATE_ROUTE.withdrawal}
            className="tt-withdrawals-v2-btn-primary max-md:min-h-11 max-md:w-full"
          >
            Record payout
          </Link>
        </header>

        <Link
          href="/prop-firm-expenses#prop-firm"
          className="tt-withdrawals-v2-workflow-link"
        >
          <span className="min-w-0">
            <span className="tt-withdrawals-v2-workflow-title">
              Prop Firm Expenses
            </span>
            <span className="tt-withdrawals-v2-workflow-meta">
              Track eval fees, resets, and net prop profit
            </span>
          </span>
          <span className="shrink-0 text-lg text-[var(--tt-positive)]" aria-hidden>
            →
          </span>
        </Link>

        <div className="tt-withdrawals-v2-filter-bar">
          <TradeAccountPicker
            accounts={[]}
            isPro={false}
            copyGroups={[]}
            filterValue={accountFilter}
            filterOptions={accountOptions}
            onFilterChange={(value) => {
              setAccountFilter(value)
              setSelectedDateKey(null)
            }}
            filterPlaceholder="All Accounts"
            showExternalCreateButton={false}
            hideManageAccounts
          />
        </div>

        {error ? (
          <div className="tt-withdrawals-v2-error">
            {error}{" "}
            <button type="button" onClick={() => void refresh()} className="underline">
              Retry
            </button>
          </div>
        ) : null}

        {!error && loadWarnings.length > 0 ? (
          <div className="tt-withdrawals-v2-warning space-y-2">
            {loadWarnings.map((message) => (
              <p key={message}>{message}</p>
            ))}
            <button type="button" onClick={() => void refresh()} className="underline">
              Retry
            </button>
          </div>
        ) : null}

        {showInitialLoading ? (
          <p className="tt-withdrawals-v2-muted">Loading withdrawal history…</p>
        ) : filteredByAccount.length === 0 && !error ? (
          <>
            <div className="tt-withdrawals-v2-kpi-grid">
              <div className="tt-withdrawals-v2-kpi">
                <p className="tt-withdrawals-v2-kpi-label">Total withdrawn</p>
                <p className="tt-withdrawals-v2-kpi-value">
                  {formatCurrency(summary.total)}
                </p>
              </div>
            </div>
            <EmptyState
              title="No withdrawals yet"
              description="Payouts you record from Create will appear here."
            />
          </>
        ) : (
          <>
            <div className="tt-withdrawals-v2-kpi-grid">
              <div className="tt-withdrawals-v2-kpi">
                <p className="tt-withdrawals-v2-kpi-label">Total withdrawn</p>
                <p className="tt-withdrawals-v2-kpi-value">
                  {formatCurrency(summary.total)}
                </p>
                {summary.count > 0 ? (
                  <p className="tt-withdrawals-v2-kpi-meta">
                    {summary.count} recorded
                    {accountFilter !== "all" ? " (filtered)" : ""}
                  </p>
                ) : null}
              </div>
              {averagePayout != null ? (
                <div className="tt-withdrawals-v2-kpi">
                  <p className="tt-withdrawals-v2-kpi-label">Average payout</p>
                  <p className="tt-withdrawals-v2-kpi-value">
                    {formatCurrency(averagePayout)}
                  </p>
                  <p className="tt-withdrawals-v2-kpi-meta">
                    Across filtered history
                  </p>
                </div>
              ) : null}
            </div>

            <div className="tt-withdrawals-v2-analytics">
              <WithdrawalsEquityCurve
                data={chartPoints}
                totalWithdrawn={summary.total}
              />
              <div className="hidden md:block">
                <WithdrawalsCalendar
                  byDate={byDate}
                  selectedDateKey={selectedDateKey}
                  onSelectDateKey={setSelectedDateKey}
                />
              </div>
            </div>
          </>
        )}

        {!showInitialLoading && filteredItems.length > 0 ? (
          <div
            className={
              historySplit === "split"
                ? "tt-withdrawals-v2-history-grid tt-withdrawals-v2-history-grid--split"
                : "tt-withdrawals-v2-history-grid"
            }
          >
            {liveItems.length > 0 ? (
              <section className="min-w-0">
                <h2 className="tt-withdrawals-v2-section-title">Live withdrawals</h2>
                <ul className="tt-withdrawals-v2-history-list">
                  {liveItems.map((item) => (
                    <li key={item.id}>
                      <WithdrawalHistoryRow
                        item={item}
                        account={accountsById[item.accountId]}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {propItems.length > 0 ? (
              <section className="min-w-0">
                <h2 className="tt-withdrawals-v2-section-title">Prop payouts</h2>
                <ul className="tt-withdrawals-v2-history-list">
                  {propItems.map((item) => (
                    <li key={item.id}>
                      <WithdrawalHistoryRow
                        item={item}
                        account={accountsById[item.accountId]}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {filteredItems.length === 0 && filteredByAccount.length > 0 ? (
              <p className="tt-withdrawals-v2-muted text-center">
                No withdrawals on the selected date.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}