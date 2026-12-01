import {
  futuresCalendarWeekdayFromEntryTrade,
  tradeMatchesEntryHourET,
} from "@/lib/analytics/dashboardChartBuckets"
import type { DashboardChartDrilldownSeed } from "@/lib/dashboardChartDrilldownStore"
import type { DashboardTradeDateFields } from "@/lib/dashboardTradeDate"

export function tradeMatchesDashboardChartDrilldown(
  trade: DashboardTradeDateFields,
  seed: DashboardChartDrilldownSeed | null | undefined
): boolean {
  if (!seed) return true
  if (seed.futuresWeekdayCalendar != null) {
    const weekday = futuresCalendarWeekdayFromEntryTrade(trade)
    if (weekday !== seed.futuresWeekdayCalendar) return false
  }
  if (seed.entryHourET != null) {
    if (!tradeMatchesEntryHourET(trade, seed.entryHourET)) return false
  }
  return true
}