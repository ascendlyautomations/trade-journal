import type { DashboardChartBarPoint } from "@/lib/analytics/dashboardChartBuckets"

export type HourSupportStats = {
  activeHourCount: number
  mostTradedHour: number | null
  mostTradedCount: number
}

/** Derived from hourly bucket points — no new backend fields. */
export function deriveHourSupportStats(
  points: DashboardChartBarPoint[]
): HourSupportStats {
  const withTrades = points.filter((p) => p.tradeCount > 0)
  let mostTradedHour: number | null = null
  let mostTradedCount = 0

  for (const point of withTrades) {
    const hour = point.hourET
    if (hour == null) continue
    const shouldPick =
      point.tradeCount > mostTradedCount ||
      (point.tradeCount === mostTradedCount &&
        (mostTradedHour == null || hour < mostTradedHour))
    if (shouldPick) {
      mostTradedHour = hour
      mostTradedCount = point.tradeCount
    }
  }

  return {
    activeHourCount: withTrades.length,
    mostTradedHour,
    mostTradedCount,
  }
}