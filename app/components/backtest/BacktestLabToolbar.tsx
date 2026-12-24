"use client"

import { useMemo, useState } from "react"
import { SlidersHorizontal } from "lucide-react"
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
  BACKTEST_LAB_TOOLBAR_ACCOUNT_SELECT_PROPS,
} from "@/lib/backtestLabUiStyles"
import { formatTradeAccountNameSizeLine } from "@/lib/tradeAccountDisplay"
import { ACCOUNT_DROPDOWN_V2_TOOLBAR_ACCOUNT_SLOT_CLASS } from "@/lib/accountDropdownStyles"
import {
  MANAGE_ACCOUNTS_VALUE,
  navigateToManageAccounts,
} from "@/app/components/TradeFilterBar"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import MobileWebFilterTrigger from "@/app/components/mobile/MobileWebFilterTrigger"
import MobileWebBacktestFilterSheet from "@/app/components/mobile/backtest/MobileWebBacktestFilterSheet"
import { MOBILE_WEB_SHELL_HIDE_DESKTOP } from "@/lib/mobileWebDesignStandards"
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
}: BacktestLabToolbarProps) {
  const router = useRouter()
  const [filtersDialogOpen, setFiltersDialogOpen] = useState(false)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const secondaryCount = useMemo(
    () => countActiveSecondaryFilters(filters),
    [filters]
  )
  const mobileFilterCount = useMemo(() => {
    let count = secondaryCount
    if (filters.strategy !== BACKTEST_LAB_FILTER_ALL) count += 1
    return count
  }, [filters.strategy, secondaryCount])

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
      {...BACKTEST_LAB_TOOLBAR_ACCOUNT_SELECT_PROPS}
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

  const filtersTrigger = (
    <button
      type="button"
      className="tt-backtest-v2-toolbar-filters-btn tt-mobile-web-hit-y shrink-0"
      onClick={() => setFiltersDialogOpen(true)}
      aria-label={
        secondaryCount > 0
          ? `Filters, ${secondaryCount} active`
          : "Filters"
      }
    >
      <SlidersHorizontal className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
      <span className="truncate">Filters</span>
      {secondaryCount > 0 ? (
        <span className="rounded-full bg-[color:var(--tt-accent)]/20 px-1.5 py-0.5 text-[10px] font-bold text-[color:var(--tt-accent)]">
          {secondaryCount}
        </span>
      ) : null}
    </button>
  )

  return (
    <div className="tt-backtest-v2-stack">
      <div
        className="tt-trades-v2-filter-bar tt-backtest-v2-scope-toolbar relative z-10 hidden w-full max-w-full flex-wrap items-center gap-2 overflow-visible lg:flex lg:flex-nowrap"
        role="toolbar"
        aria-label="Backtest filters and actions"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className={ACCOUNT_DROPDOWN_V2_TOOLBAR_ACCOUNT_SLOT_CLASS}>
            {accountSelect()}
          </div>
          {filtersTrigger}
        </div>
        <button
          type="button"
          onClick={onLogTrade}
          className="tt-v2-btn-primary tt-backtest-v2-toolbar-primary-btn ml-auto shrink-0"
        >
          Log Backtest Trade
        </button>
      </div>

      <div className={MOBILE_WEB_SHELL_HIDE_DESKTOP}>
        <header className="flex h-11 min-w-0 items-center gap-2 px-1">
          <div className={`min-w-0 flex-1 ${ACCOUNT_DROPDOWN_V2_TOOLBAR_ACCOUNT_SLOT_CLASS}`}>
            {accountSelect()}
          </div>
          <MobileWebFilterTrigger
            onClick={() => setMobileFiltersOpen(true)}
            activeCount={mobileFilterCount}
            ariaLabel="Backtest filters"
          />
          <button
            type="button"
            onClick={onLogTrade}
            className="tt-v2-btn-primary tt-mobile-web-hit-y shrink-0 whitespace-nowrap px-3 text-sm"
          >
            Log trade
          </button>
        </header>
      </div>

      <MobileWebBacktestFilterSheet
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        filters={filters}
        onFiltersChange={onFiltersChange}
        strategyGroups={strategyGroups}
        tickerOptions={tickerOptions}
      />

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