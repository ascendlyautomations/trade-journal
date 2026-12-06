import { isBackendV2Enabled } from "../backendV2/flags.ts"
import { isCopyGroupFilterValue } from "../tradeAccountSelection.ts"
import type { DashboardChartDrilldownSeed } from "../dashboardChartDrilldownStore.ts"
import type { TradesPageAdvancedFilters } from "../tradesPageFilters.ts"

export type TradesListV2Mode = "off" | "paged" | "fetch_all"

export type TradesListV2ModeInput = {
  userId?: string | null
  isDemo?: boolean
  chartDrilldown: DashboardChartDrilldownSeed | null
  accountFilter: string
  selectedDate: string
  advancedFilters: TradesPageAdvancedFilters
}

export function resolveTradesListV2Mode(
  input: TradesListV2ModeInput
): TradesListV2Mode {
  if (!isBackendV2Enabled("tradesList")) return "off"
  if (!isBackendV2Enabled("tradeJournalSummaryV2")) return "off"
  if (input.isDemo || !input.userId?.trim()) return "off"

  const clientOnlyFilter =
    Boolean(input.chartDrilldown) ||
    input.accountFilter === "copy_all" ||
    isCopyGroupFilterValue(input.accountFilter) ||
    input.advancedFilters.pictureOnly ||
    Boolean(input.advancedFilters.holdDurationBucket.trim()) ||
    (input.advancedFilters.symbolTicker.trim() &&
      input.advancedFilters.setupStrategy.trim())

  if (clientOnlyFilter) return "fetch_all"
  return "paged"
}

export function tradesListV2Active(mode: TradesListV2Mode): boolean {
  return mode === "paged" || mode === "fetch_all"
}