import { describe, expect, it } from "vitest"
import { deriveHourSupportStats } from "./dashboardHourSupportStats"
import type { DashboardChartBarPoint } from "@/lib/analytics/dashboardChartBuckets"

function hourPoint(hour: number, tradeCount: number): DashboardChartBarPoint {
  return {
    id: String(hour).padStart(2, "0"),
    label: String(hour),
    value: 0,
    tradeCount,
    winRate: null,
    hourET: hour,
  }
}

describe("deriveHourSupportStats", () => {
  it("counts hours with trades as active", () => {
    const points = Array.from({ length: 24 }, (_, h) => hourPoint(h, h === 3 || h === 9 ? 2 : 0))
    expect(deriveHourSupportStats(points).activeHourCount).toBe(2)
  })

  it("picks most traded hour with earliest tie-break", () => {
    const points = Array.from({ length: 24 }, (_, h) =>
      hourPoint(h, h === 14 || h === 10 ? 5 : 0)
    )
    const stats = deriveHourSupportStats(points)
    expect(stats.mostTradedHour).toBe(10)
    expect(stats.mostTradedCount).toBe(5)
  })
})