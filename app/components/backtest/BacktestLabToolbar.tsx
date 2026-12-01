"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import CustomSelect from "@/app/components/CustomSelect"
import NativeDateInput from "@/app/components/ui/NativeDateInput"
import BacktestLabDesktopFiltersDialog from "@/app/components/backtest/BacktestLabDesktopFiltersDialog"
import {
  BACKTEST_LAB_FILTER_ALL,
  BACKTEST_LAB_NO_STRATEGY,
  normalizeBacktestLabFilterDate,
  type BacktestLabFilterState,
  type BacktestLabResultFilter,
  type BacktestLabStrategyGroup,
} from "@/lib/backtestLabFilters"
import {
  BACKTEST_LAB_DATE_FIELD_CLASS,
  BACKTEST_LAB_SELECT_PROPS,
} from "@/lib/backtestLabUiStyles"
import { formatTradeAccountNameSizeLine } from "@/lib/tradeAccountDisplay"
import {
  MANAGE_ACCOUNTS_VALUE,
  navigateToManageAccounts,
} from "@/app/components/TradeFilterBar"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import type { ReactNode } from "react"

function FilterField({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="block min-w-0 space-y-1">
      <p className="tt-backtest-v2-filter-field-label">{label}</p>
      {children}
    </div>
  )
}

export type BacktestLabToolbarProps = {
  filters: BacktestLabFilterState
  onFiltersChange: (next: BacktestLabFilterState) => void
  accountOptions: Array<{ value: string; label: string }>
  strategyGroups: BacktestLabStrategyGroup[]
  tickerOptions: string[]
  onLogTrade: () => void
  onShare: () => void
}

const RESULT_OPTIONS: { label: string; value: BacktestLabResultFilter }[] = [
  { label: "All results", value: "all" },
  { label: "Wins only", value: "wins" },
  { label: "Losses only", value: "losses" },
]

const REVIEW_OPTIONS = [
  { label: "All review states", value: "all" as const },
  { label: "Reviewed", value: "reviewed" as const },
  { label: "Needs review", value: "needs_review" as const },
]

const DOCUMENTATION_OPTIONS = [
  { label: "All documentation", value: "all" as const },
  { label: "Incomplete only", value: "incomplete" as const },
]

function countActiveSecondaryFilters(filters: BacktestLabFilterState): number {
  let count = 0
  if (filters.strategy !== BACKTEST_LAB_FILTER_ALL) count += 1
  if (filters.ticker !== BACKTEST_LAB_FILTER_ALL) count += 1
  if (filters.result !== "all") count += 1
  if (filters.review !== "all") count += 1
  if (filters.documentation !== "all") count += 1
  if (normalizeBacktestLabFilterDate(filters.dateStart)) count += 1
  if (normalizeBacktestLabFilterDate(filters.dateEnd)) count += 1
  return count
}

export default function BacktestLabToolbar({
  filters,
  onFiltersChange,
  accountOptions,
  strategyGroups,
  tickerOptions,
  onLogTrade,
  onShare,
}: BacktestLabToolbarProps) {
  const router = useRouter()
  const [filtersDialogOpen, setFiltersDialogOpen] = useState(false)
  const secondaryCount = useMemo(
    () => countActiveSecondaryFilters(filters),
    [filters]
  )

  const patch = (partial: Partial<BacktestLabFilterState>) => {
    const next = { ...filters, ...partial }
    if ("dateStart" in partial) {
      next.dateStart = normalizeBacktestLabFilterDate(partial.dateStart)
    }
    if ("dateEnd" in partial) {
      next.dateEnd = normalizeBacktestLabFilterDate(partial.dateEnd)
    }
    onFiltersChange(next)
  }

  const strategySelectOptions = [
    { label: "All strategies", value: BACKTEST_LAB_FILTER_ALL },
    { label: "No strategy label", value: BACKTEST_LAB_NO_STRATEGY },
    ...strategyGroups
      .filter((g) => g.key !== BACKTEST_LAB_NO_STRATEGY)
      .map((g) => ({ label: g.label, value: g.key })),
  ]

  const accountSelectOptions = useMemo(
    () => [
      { label: "All backtest accounts", value: BACKTEST_LAB_FILTER_ALL },
      ...accountOptions,
      { label: "────────────", value: "__divider__", disabled: true },
      { label: "⚙️ Manage Accounts", value: MANAGE_ACCOUNTS_VALUE },
    ],
    [accountOptions]
  )

  const onAccountChange = (value: string) => {
    if (value === MANAGE_ACCOUNTS_VALUE) {
      if (isExploreWriteBlocked()) {
        requestDemoSignup("save")
        return
      }
      navigateToManageAccounts(router)
      return
    }
    if (value === "__divider__") return
    patch({ accountId: value })
  }

  const accountSelect = () => (
    <CustomSelect
      {...BACKTEST_LAB_SELECT_PROPS}
      value={filters.accountId}
      onChange={onAccountChange}
      aria-label="Backtest account"
      options={accountSelectOptions}
    />
  )

  const strategySelect = () => (
    <CustomSelect
      {...BACKTEST_LAB_SELECT_PROPS}
      value={filters.strategy}
      onChange={(value) => patch({ strategy: value })}
      aria-label="Strategy"
      options={strategySelectOptions}
    />
  )

  const tickerSelect = () => (
    <CustomSelect
      {...BACKTEST_LAB_SELECT_PROPS}
      value={filters.ticker}
      onChange={(value) => patch({ ticker: value })}
      aria-label="Instrument"
      options={[
        { label: "All instruments", value: BACKTEST_LAB_FILTER_ALL },
        ...tickerOptions.map((t) => ({ label: t, value: t })),
      ]}
    />
  )

  const resultSelect = () => (
    <CustomSelect
      {...BACKTEST_LAB_SELECT_PROPS}
      value={filters.result}
      onChange={(value) =>
        patch({ result: value as BacktestLabResultFilter })
      }
      aria-label="Trade result"
      options={RESULT_OPTIONS}
    />
  )

  const reviewSelect = () => (
    <CustomSelect
      {...BACKTEST_LAB_SELECT_PROPS}
      value={filters.review}
      onChange={(value) => patch({ review: value as typeof filters.review })}
      aria-label="Review state"
      options={REVIEW_OPTIONS}
    />
  )

  const documentationSelect = () => (
    <CustomSelect
      {...BACKTEST_LAB_SELECT_PROPS}
      value={filters.documentation}
      onChange={(value) =>
        patch({ documentation: value as typeof filters.documentation })
      }
      aria-label="Documentation completeness"
      options={DOCUMENTATION_OPTIONS}
    />
  )

  const dateRange = () => (
    <div className="backtest-lab-filter-span-2 flex min-w-0 items-center gap-2">
      <NativeDateInput
        value={normalizeBacktestLabFilterDate(filters.dateStart)}
        onChange={(e) => patch({ dateStart: e.target.value })}
        placeholder="From date"
        aria-label="From date"
        className={`${BACKTEST_LAB_DATE_FIELD_CLASS} min-w-0 flex-1`}
      />
      <span className="tt-backtest-v2-muted shrink-0 text-sm font-medium" aria-hidden>
        To
      </span>
      <NativeDateInput
        value={normalizeBacktestLabFilterDate(filters.dateEnd)}
        onChange={(e) => patch({ dateEnd: e.target.value })}
        placeholder="End date"
        aria-label="To date"
        className={`${BACKTEST_LAB_DATE_FIELD_CLASS} min-w-0 flex-1`}
      />
    </div>
  )

  return (
    <div className="tt-backtest-v2-stack">
      <div className="tt-backtest-v2-toolbar-row">
        <p className="tt-backtest-v2-lede m-0 max-w-2xl md:flex-1">
          Isolated backtests — does not affect dashboard, leaderboard, or live
          trade analytics.
        </p>
        <div className="tt-backtest-v2-primary-actions">
          <button type="button" onClick={onLogTrade} className="tt-backtest-v2-btn-primary">
            Log Backtest Trade
          </button>
          <button
            type="button"
            onClick={onShare}
            className="tt-backtest-v2-btn-secondary"
            title="Share performance"
            aria-label="Share performance"
          >
            Share
          </button>
        </div>
      </div>

      <div className="space-y-2 md:hidden">
        <FilterField label="Account">{accountSelect()}</FilterField>
        <FilterField label="Strategy">{strategySelect()}</FilterField>
        <details className="tt-backtest-v2-card">
          <summary className="flex min-h-11 cursor-pointer list-none items-center px-3 text-xs font-semibold text-[color:var(--tt-text)] [&::-webkit-details-marker]:hidden">
            More filters
            {secondaryCount > 0 ? (
              <span className="ml-2 rounded-full bg-[color:var(--tt-accent)]/20 px-2 py-0.5 text-[10px] font-bold text-[color:var(--tt-accent)]">
                {secondaryCount}
              </span>
            ) : null}
          </summary>
          <div className="space-y-2 border-t border-[color:var(--tt-border)] px-3 py-2.5">
            <FilterField label="Instrument">{tickerSelect()}</FilterField>
            <FilterField label="Result">{resultSelect()}</FilterField>
            <FilterField label="Date range">{dateRange()}</FilterField>
            <FilterField label="Review">{reviewSelect()}</FilterField>
            <FilterField label="Documentation">{documentationSelect()}</FilterField>
          </div>
        </details>
      </div>

      <div className="hidden md:block">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[12rem] flex-1">
            <FilterField label="Account">{accountSelect()}</FilterField>
          </div>
          <div className="flex min-w-[16rem] flex-1 flex-wrap items-end gap-2 lg:max-w-md">
            <FilterField label="From">
              <NativeDateInput
                value={normalizeBacktestLabFilterDate(filters.dateStart)}
                onChange={(e) => patch({ dateStart: e.target.value })}
                placeholder="From"
                aria-label="From date"
                className={`${BACKTEST_LAB_DATE_FIELD_CLASS} w-full min-w-0`}
              />
            </FilterField>
            <FilterField label="To">
              <NativeDateInput
                value={normalizeBacktestLabFilterDate(filters.dateEnd)}
                onChange={(e) => patch({ dateEnd: e.target.value })}
                placeholder="To"
                aria-label="To date"
                className={`${BACKTEST_LAB_DATE_FIELD_CLASS} w-full min-w-0`}
              />
            </FilterField>
          </div>
          <button
            type="button"
            className="tt-backtest-v2-btn-ghost shrink-0"
            onClick={() => setFiltersDialogOpen(true)}
          >
            More filters
            {secondaryCount > 0 ? ` (${secondaryCount})` : ""}
          </button>
        </div>
      </div>

      <BacktestLabDesktopFiltersDialog
        open={filtersDialogOpen}
        onClose={() => setFiltersDialogOpen(false)}
        filters={filters}
        onFiltersChange={onFiltersChange}
        strategyGroups={strategyGroups}
        tickerOptions={tickerOptions}
      />
    </div>
  )
}

export function buildBacktestAccountFilterOptions(
  trades: readonly Record<string, unknown>[],
  accounts: readonly Record<string, unknown>[]
): Array<{ value: string; label: string }> {
  const byId = new Map<string, string>()
  for (const account of accounts) {
    const category = String(account.category ?? "").trim()
    const mode = String(account.mode ?? "").trim().toLowerCase()
    if (category !== "Backtest" && mode !== "backtest") continue
    const id = String(account.id ?? "").trim()
    if (!id) continue
    const accountName =
      account.name == null ? null : String(account.name)
    const accountSize =
      account.account_size == null ? null : String(account.account_size)
    const label = formatTradeAccountNameSizeLine(
      { account_name: accountName, account_size: accountSize },
      { name: accountName, account_size: accountSize }
    )
    byId.set(id, label || String(account.name ?? "Backtest account"))
  }
  for (const trade of trades) {
    const id = String(trade.account_id ?? "").trim()
    if (!id || byId.has(id)) continue
    const label = formatTradeAccountNameSizeLine(trade as never, null)
    byId.set(id, label || "Backtest account")
  }
  return Array.from(byId.entries())
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label))
}