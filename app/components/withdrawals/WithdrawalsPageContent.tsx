"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { Banknote, ChevronRight, ReceiptText } from "lucide-react"
import TradeAccountPicker from "@/app/components/TradeAccountPicker"
import { ACCOUNT_DROPDOWN_V2_TOOLBAR_ACCOUNT_SLOT_CLASS } from "@/lib/accountDropdownStyles"
import CustomSelect from "@/app/components/CustomSelect"
import DashboardTimeframePicker from "@/app/components/dashboard/DashboardTimeframePicker"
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
  filterPayoutHistoryByTimeframe,
  groupWithdrawalsByDateKey,
  WITHDRAWALS_TIMEFRAME_OPTIONS,
  withdrawalsTimeframeSelectValue,
} from "@/lib/withdrawalsPresentation"

const PORTAL_MENU_CLASS =
  "tt-withdrawals-v2-portaled-menu fixed z-[10070] max-h-60 overflow-y-auto rounded-lg shadow-lg"

export default function WithdrawalsPageContent() {
  useScrollPageTopOnMount()
  const router = useRouter()
  const { user, loading: profileLoading } = useUserProfile()
  const { loading, error, loadWarnings, items, accounts, accountsById, refresh } =
    useWithdrawalsHistory(user?.id)

  const [accountFilter, setAccountFilter] = useState("all")
  const [timeFilter, setTimeFilter] = useState("all")
  const [customRangeStart, setCustomRangeStart] = useState("")
  const [customRangeEnd, setCustomRangeEnd] = useState("")
  const [customPickerOpen, setCustomPickerOpen] = useState(false)
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null)

  const accountOptions = useMemo(
    () => buildWithdrawalsAccountFilterOptions(accounts),
    [accounts]
  )

  const filteredByAccount = useMemo(
    () => filterPayoutHistoryByAccountFilter(items, accountFilter),
    [items, accountFilter]
  )

  const filteredByScope = useMemo(
    () =>
      filterPayoutHistoryByTimeframe(filteredByAccount, {
        timeFilter,
        customRangeStart,
        customRangeEnd,
      }),
    [filteredByAccount, timeFilter, customRangeStart, customRangeEnd]
  )

  const summary = useMemo(
    () => payoutHistorySummary(filteredByScope),
    [filteredByScope]
  )

  const filteredItems = useMemo(
    () => filterPayoutHistoryBySelectedDate(filteredByScope, selectedDateKey),
    [filteredByScope, selectedDateKey]
  )

  const averagePayout =
    summary.count > 0 ? summary.total / summary.count : null

  const chartPoints = useMemo(
    () => buildCumulativeWithdrawalChartPoints(filteredByScope),
    [filteredByScope]
  )

  const byDate = useMemo(
    () => groupWithdrawalsByDateKey(filteredByScope),
    [filteredByScope]
  )

  const liveItems = useMemo(
    () => filterLiveWithdrawals(filteredItems, accountsById),
    [filteredItems, accountsById]
  )
  const propItems = useMemo(
    () => filterPropPayouts(filteredItems, accountsById),
    [filteredItems, accountsById]
  )

  const accountScopedCount = filteredByAccount.length
  const hasAnyWithdrawals = items.length > 0
  const hasScopedResults = filteredByScope.length > 0

  const timeframeSelectValue = withdrawalsTimeframeSelectValue(
    timeFilter,
    customRangeStart,
    customRangeEnd
  )

  if (!profileLoading && !user) {
    router.replace("/login")
    return null
  }

  const showInitialLoading =
    (profileLoading || loading) && items.length === 0 && !error

  return (
    <div
      data-tt-withdrawals-v2
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className={`tt-withdrawals-v2-page max-md:px-3 ${AUTH_PAGE_CONTAINER_CLASS}`}
    >
      <div className="tt-withdrawals-v2-stack">
        <h1 className="sr-only">Withdrawals</h1>

        <div className="tt-withdrawals-v2-filter-bar-root">
          <div className="tt-trades-v2-filter-bar tt-withdrawals-v2-action-toolbar">
            <div
              className="tt-dash-v2-filter-toolbar tt-withdrawals-v2-filter-bar-controls relative z-50 w-full max-w-full overflow-visible px-2 py-3"
              style={{ ["--tt-control-height" as string]: "34px" }}
              role="toolbar"
              aria-label="Withdrawal filters"
            >
              <div className="tt-withdrawals-v2-filter-bar-leading">
                <div
                  className={`tt-dash-v2-filter-toolbar__account ${ACCOUNT_DROPDOWN_V2_TOOLBAR_ACCOUNT_SLOT_CLASS} tt-v2-toolbar-account-slot`}
                >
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
                    filterLayout="v2"
                    showExternalCreateButton={false}
                    className="h-full w-full min-h-0"
                  />
                </div>
                <div className="tt-dash-v2-filter-toolbar__timeframe min-w-0 w-full max-w-[10.5rem] shrink-0 sm:w-[10.5rem]">
                  <CustomSelect
                    value={timeframeSelectValue}
                    onChange={(value) => {
                      if (value === "custom") {
                        setCustomPickerOpen(true)
                        return
                      }
                      setTimeFilter(value)
                      setCustomRangeStart("")
                      setCustomRangeEnd("")
                      setSelectedDateKey(null)
                    }}
                    className="h-full w-full min-h-0"
                    triggerClassName="tt-trades-v2-toolbar-select tt-mobile-web-hit-y h-full w-full min-h-0"
                    menuClassName={PORTAL_MENU_CLASS}
                    options={[...WITHDRAWALS_TIMEFRAME_OPTIONS]}
                    aria-label="Timeframe"
                  />
                </div>
              </div>
              <div className="tt-withdrawals-v2-filter-bar-trailing">
                <Link
                  href={CREATE_ROUTE.withdrawal}
                  className="tt-withdrawals-v2-btn-primary tt-withdrawals-v2-btn-primary--toolbar max-md:min-h-11 max-md:w-full"
                  data-tt-tour-target="payoutsHistory"
                >
                  Record Payout
                </Link>
              </div>
            </div>
          </div>
        </div>

        <DashboardTimeframePicker
          open={customPickerOpen}
          onClose={() => setCustomPickerOpen(false)}
          presentation="modal"
          timeframe="custom"
          onTimeframeChange={() => setTimeFilter("custom")}
          selectedDate=""
          onSelectedDateChange={() => {}}
          customRangeStart={customRangeStart}
          customRangeEnd={customRangeEnd}
          onCustomRangeApply={(start, end) => {
            setCustomRangeStart(start)
            setCustomRangeEnd(end)
            setTimeFilter("custom")
            setSelectedDateKey(null)
          }}
        />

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
                    {accountFilter !== "all" || timeFilter !== "all"
                      ? " (filtered)"
                      : ""}
                  </p>
                ) : null}
              </div>
              {averagePayout != null ? (
                <div className="tt-withdrawals-v2-kpi">
                  <p className="tt-withdrawals-v2-kpi-label">Average payout</p>
                  <p className="tt-withdrawals-v2-kpi-value">
                    {formatCurrency(averagePayout)}
                  </p>
                  <p className="tt-withdrawals-v2-kpi-meta">Across filtered history</p>
                </div>
              ) : null}
            </div>

            <Link
              href="/prop-firm-expenses#prop-firm"
              className="tt-withdrawals-v2-related-card"
            >
              <span className="tt-withdrawals-v2-related-icon" aria-hidden>
                <ReceiptText className="h-5 w-5 text-[color:var(--tt-accent)]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="tt-withdrawals-v2-related-title">
                  Prop Firm Expenses
                </span>
                <span className="tt-withdrawals-v2-related-meta">
                  Track eval fees, resets, and net prop profit
                </span>
              </span>
              <ChevronRight
                className="h-5 w-5 shrink-0 text-[color:var(--tt-text-muted)]"
                aria-hidden
              />
            </Link>

            {hasScopedResults ? (
              <div className="tt-withdrawals-v2-workspace">
                <div className="tt-withdrawals-v2-workspace-col">
                  <WithdrawalsEquityCurve
                    data={chartPoints}
                    totalWithdrawn={summary.total}
                  />
                  {propItems.length > 0 ? (
                    <section className="tt-withdrawals-v2-history-block min-w-0">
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
                </div>
                <div className="tt-withdrawals-v2-workspace-col">
                  <div className="hidden md:block min-w-0">
                    <WithdrawalsCalendar
                      byDate={byDate}
                      selectedDateKey={selectedDateKey}
                      onSelectDateKey={setSelectedDateKey}
                    />
                  </div>
                  {liveItems.length > 0 ? (
                    <section className="tt-withdrawals-v2-history-block min-w-0">
                      <h2 className="tt-withdrawals-v2-section-title">
                        Live withdrawals
                      </h2>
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
                </div>
              </div>
            ) : null}
          </>
        )}

        {!showInitialLoading && !error ? (
          !hasAnyWithdrawals ? (
            <div className="tt-withdrawals-v2-empty-panel">
              <Banknote
                className="h-10 w-10 text-[color:var(--tt-accent)]"
                aria-hidden
              />
              <p className="tt-withdrawals-v2-empty-title">No withdrawals yet</p>
              <p className="tt-withdrawals-v2-empty-msg">
                Payouts you record from Create appear here with your withdrawal
                date.
              </p>
            </div>
          ) : !hasScopedResults ? (
            <div className="tt-withdrawals-v2-empty-panel">
              <Banknote
                className="h-10 w-10 text-[color:var(--tt-text-muted)]"
                aria-hidden
              />
              <p className="tt-withdrawals-v2-empty-title">
                No matching withdrawals
              </p>
              <p className="tt-withdrawals-v2-empty-msg">
                {accountScopedCount === 0
                  ? "This account has no recorded payouts yet."
                  : "Try a wider timeframe or choose a different account."}
              </p>
            </div>
          ) : filteredItems.length === 0 && hasScopedResults ? (
            <p className="tt-withdrawals-v2-muted text-center">
              No withdrawals on the selected calendar date.
            </p>
          ) : null
        ) : null}
      </div>
    </div>
  )
}