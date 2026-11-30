import { applyPublicVisibilityFilter } from "@/lib/analytics/publicTradeFilter"
import {
  analyticsModeEffective,
  type AnalyticsModeEffective,
} from "@/lib/analytics/analyticsModeEffective"
import {
  copyTradeParticipatingAccountIds,
  dedupeCopyTradedTradesForMetrics,
  tradeMatchesParticipatingAccountFilter,
  type CopyTradeWireRow,
} from "@/lib/copyTradePresentation"
import {
  resolveDashboardTradeDate,
  type DashboardTradeDateFields,
} from "@/lib/dashboardTradeDate"
import {
  isBacktestTrade,
  excludeBacktestTrades,
  type BacktestClassifiableTrade,
} from "@/lib/tradeModeFilters"
import type { ResolvedPortfolioScope } from "@/lib/server/ai/aiPortfolioScopeResolve"
import type { AiPortfolioScope } from "@/lib/server/ai/aiConversationTypes"
import { tradeContributesToCombinedAllAccounts } from "@/lib/tradeAccountVisibility"

export type DashboardPortfolioTradeRow = Record<string, unknown> &
  DashboardTradeDateFields &
  CopyTradeWireRow

function dashboardTradeAccountId(
  trade: DashboardPortfolioTradeRow
): string | null {
  const raw = trade.account_id
  if (raw == null) return null
  if (typeof raw === "string") return raw
  return String(raw)
}

function normalizeSelectedAccountMode(
  raw: string | null | undefined
): AnalyticsModeEffective | "all" {
  const selected = String(raw ?? "all")
    .trim()
    .toLowerCase()
  if (!selected || selected === "all") return "all"
  if (selected === "eval") return "evaluation"
  return analyticsModeEffective({
    accountMode: selected,
    accountType: selected,
    tradeMode: selected,
  })
}

export function resolveDashboardTradeAccountMode(
  trade: DashboardPortfolioTradeRow,
  linkedAccountModes: ReadonlyMap<string, string>
): AnalyticsModeEffective {
  const accountId = String(trade.account_id ?? "").trim()
  if (accountId && linkedAccountModes.has(accountId)) {
    const mode = linkedAccountModes.get(accountId) ?? ""
    return analyticsModeEffective({ accountMode: mode })
  }
  return analyticsModeEffective({
    accountMode: trade.mode as string | null,
    accountType: trade.account_type as string | null,
    tradeMode: trade.trade_mode as string | null,
  })
}

/** Mirrors ``DashboardScopeFilterSupport.matchesProfileStatisticsAccountModeFilter``. */
export function dashboardMatchesProfileStatisticsAccountModeFilter(
  trade: DashboardPortfolioTradeRow,
  selectedMode: string | null | undefined,
  linkedAccountModes: ReadonlyMap<string, string>
): boolean {
  const selected = normalizeSelectedAccountMode(selectedMode)
  const effective = resolveDashboardTradeAccountMode(trade, linkedAccountModes)
  if (selected !== "backtest" && effective === "backtest") return false
  if (selected === "all") return true
  return effective === selected
}

/** Mirrors ``DashboardAccountScopePolicy.includesTradeInDashboardStatistics``. */
export function includesTradeInDashboardStatistics(
  trade: DashboardPortfolioTradeRow,
  selectedAccountMode: string | null | undefined
): boolean {
  if (isBacktestTrade(trade as BacktestClassifiableTrade)) return false
  const selected = normalizeSelectedAccountMode(selectedAccountMode)
  if (selected === "backtest") return false
  return true
}

function startOfLocalDay(dayKey: string): Date {
  return new Date(`${dayKey}T00:00:00`)
}

function endOfLocalDay(dayKey: string): Date {
  return new Date(`${dayKey}T23:59:59.999`)
}

/** Dashboard custom interval / locked preset bounds on ``resolveDashboardTradeDate``. */
export function tradeMatchesDashboardResolvedInterval(
  trade: DashboardTradeDateFields,
  resolvedStartDate: string | null,
  resolvedEndDate: string | null
): boolean {
  if (!resolvedStartDate && !resolvedEndDate) return true
  const stamp = resolveDashboardTradeDate(trade)
  if (!stamp) return false
  if (resolvedStartDate) {
    const start = startOfLocalDay(resolvedStartDate.trim())
    if (stamp < start) return false
  }
  if (resolvedEndDate) {
    const end = endOfLocalDay(resolvedEndDate.trim())
    if (stamp > end) return false
  }
  return true
}

function tradeMatchesAccountScope(
  trade: DashboardPortfolioTradeRow,
  accountIds: string[] | null
): boolean {
  if (!accountIds || accountIds.length === 0) return true
  if (accountIds.length === 1) {
    return tradeMatchesParticipatingAccountFilter(trade, accountIds[0]!)
  }
  const participating = copyTradeParticipatingAccountIds(trade)
  if (participating.length > 0) {
    return participating.some((id) => accountIds.includes(id))
  }
  const rowAccount = String(trade.account_id ?? "").trim()
  return accountIds.includes(rowAccount)
}

/** Profile → Stats public universe (`is_public` only), not web note heuristic. */
export function isProfileStatisticsPublicTrade(
  trade: DashboardPortfolioTradeRow
): boolean {
  return trade.is_public === true
}

export function shouldDedupeCopyMetricsForScope(scope: AiPortfolioScope): boolean {
  return scope.dedupeCopyMetrics === true
}

export function applyDashboardPortfolioTradeScope(
  rows: DashboardPortfolioTradeRow[],
  scope: AiPortfolioScope,
  resolved: ResolvedPortfolioScope,
  linkedAccountModes: ReadonlyMap<string, string>,
  accountShowInDropdowns: ReadonlyMap<string, boolean> = new Map()
): DashboardPortfolioTradeRow[] {
  const accountIds =
    Array.isArray(scope.accountIds) && scope.accountIds.length > 0
      ? scope.accountIds
      : null

  let filtered = rows.filter((t) =>
    includesTradeInDashboardStatistics(t, scope.accountMode)
  )

  if (!accountIds) {
    filtered = excludeBacktestTrades(filtered)
  }

  filtered = filtered.filter((t) => tradeMatchesAccountScope(t, accountIds))

  if (!accountIds) {
    filtered = filtered.filter((t) => {
      const id = String(t.account_id ?? "").trim()
      const show =
        id && accountShowInDropdowns.has(id)
          ? accountShowInDropdowns.get(id)
          : undefined
      return tradeContributesToCombinedAllAccounts(
        { account_id: dashboardTradeAccountId(t) },
        {
          show_in_account_dropdowns: show,
        }
      )
    })
  }

  filtered = filtered.filter((t) =>
    tradeMatchesDashboardResolvedInterval(
      t,
      resolved.resolvedStartDate,
      resolved.resolvedEndDate
    )
  )

  filtered = filtered.filter((t) =>
    dashboardMatchesProfileStatisticsAccountModeFilter(
      t,
      scope.accountMode,
      linkedAccountModes
    )
  )

  filtered = applyPublicVisibilityFilter(
    filtered,
    Boolean(scope.showPublicOnly),
    isProfileStatisticsPublicTrade
  )

  if (shouldDedupeCopyMetricsForScope(scope)) {
    filtered = dedupeCopyTradedTradesForMetrics(filtered)
  }

  return filtered
}