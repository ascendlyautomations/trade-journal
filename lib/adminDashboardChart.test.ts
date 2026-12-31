import assert from "node:assert/strict"
import test from "node:test"
import { mergeAdminOverviewChartSeries } from "./adminDashboardChart.ts"

test("mergeAdminOverviewChartSeries unions days without inventing totals", () => {
  const merged = mergeAdminOverviewChartSeries(
    [{ day: "2026-01-01", count: 3 }],
    [
      { day: "2026-01-01", count: 10 },
      { day: "2026-01-02", count: 4 },
    ],
    []
  )
  assert.deepEqual(merged, [
    { day: "2026-01-01", registrations: 3, trades: 10, posts: 0 },
    { day: "2026-01-02", registrations: 0, trades: 4, posts: 0 },
  ])
})