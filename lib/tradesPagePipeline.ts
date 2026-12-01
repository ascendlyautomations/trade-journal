import type { DashboardChartDrilldownSeed } from "./dashboardChartDrilldownStore.ts"
import { tradeMatchesDashboardChartDrilldown } from "./dashboardChartDrilldownFilter.ts"
import {
  groupTradesForTradesPageDisplay,
  type TradesPageListItem,
} from "./copyTradePresentation.ts"
import {
  tradeMatchesTradesPageAdvancedFilters,
  tradeMatchesTradesPageSearch,
  tradeMatchesTradesResultFilter,
  type TradesPageAdvancedFilters,
  type TradesResultFilter,
} from "./tradesPageFilters.ts"
import { sortTradesForDisplay, type TradesSortKey } from "./tradesSort.ts"

export type BuildTradesPageListInput = {
  trades: readonly Record<string, unknown>[]
  chartDrilldown: DashboardChartDrilldownSeed | null
  advancedFilters: TradesPageAdvancedFilters
  resultFilter: TradesResultFilter
  searchQuery: string
  sortBy: TradesSortKey
  accountById?: Record<string, { name?: string | null }> | null
}

/**
 * Search and sort run on the scoped trade set, then copy-group presentation runs once.
 */
export function buildTradesPageDisplayPipeline(
  input: BuildTradesPageListInput
): {
  eligibleTrades: Record<string, unknown>[]
  tradeListItems: TradesPageListItem[]
} {
  let rows = [...input.trades]

  rows = rows.filter((trade) => {
    if (
      input.chartDrilldown &&
      !tradeMatchesDashboardChartDrilldown(trade, input.chartDrilldown)
    ) {
      return false
    }
    if (!tradeMatchesTradesResultFilter(trade, input.resultFilter)) return false
    if (!tradeMatchesTradesPageAdvancedFilters(trade, input.advancedFilters)) {
      return false
    }
    if (
      !tradeMatchesTradesPageSearch(
        trade,
        input.searchQuery,
        input.accountById
      )
    ) {
      return false
    }
    return true
  })

  const sorted = sortTradesForDisplay(rows, input.sortBy)
  const tradeListItems = groupTradesForTradesPageDisplay(sorted)

  return { eligibleTrades: sorted, tradeListItems }
}