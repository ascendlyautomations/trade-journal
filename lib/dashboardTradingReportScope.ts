import {
  tradeMatchesDashboardAccountFilters,
  type DashboardAccountOption,
} from "@/app/components/dashboard/dashboardGearUtils"
import type { DashboardAccountRow } from "@/app/components/dashboard/dashboardTypes"

export type DashboardTradingReportScope = {
  accountFilter: string
  accountTypeFilter: string
  accountById: Record<string, DashboardAccountRow | null | undefined>
  copyGroupAccountIds?: readonly string[]
}

export function dashboardTradingReportScopeFingerprint(
  scope: DashboardTradingReportScope
): string {
  const linked = scope.copyGroupAccountIds?.join(",") ?? ""
  return `${scope.accountFilter}|${scope.accountTypeFilter}|${linked}`
}

/** Account and trading-mode scope only — never dashboard timeframe filters. */
export function filterTradesForDashboardTradingReports<
  T extends {
    account_name?: string | null
    account_size?: string | null
    account_id?: string | null
    mode?: string | null
    account_type?: string | null
  },
>(trades: readonly T[], scope: DashboardTradingReportScope): T[] {
  return trades.filter((trade) =>
    tradeMatchesDashboardAccountFilters(
      trade,
      scope.accountFilter,
      scope.accountTypeFilter,
      scope.accountById,
      { copyGroupAccountIds: scope.copyGroupAccountIds }
    )
  )
}

export type { DashboardAccountOption }