import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  aggregateHourHeatmap,
  aggregateWeekdayHeatmap,
  calendarWeekdayForHeatmapLabel,
  entryHourETFromTrade,
  futuresCalendarWeekdayFromEntryTrade,
  getChartEntryTradingDayKey,
  tradeMatchesEntryHourET,
  tradeMatchesFuturesWeekdayHeatmapLabel,
} from "./dashboardChartBuckets.ts"

describe("dashboardChartBuckets", () => {
  it("rolls futures trading day at 6 PM ET from entry", () => {
    const before = {
      entry_time: "2026-09-02T17:59:00-04:00",
      pnl: 100,
    }
    const after = {
      entry_time: "2026-09-02T18:00:00-04:00",
      pnl: -50,
    }
    assert.equal(getChartEntryTradingDayKey(before), "2026-09-02")
    assert.equal(getChartEntryTradingDayKey(after), "2026-09-03")
  })

  it("aggregates seven weekdays including weekend sessions", () => {
    const trades = [
      {
        entry_time: "2026-09-04T10:00:00-04:00",
        pnl: 200,
      },
      {
        entry_time: "2026-09-05T10:00:00-04:00",
        pnl: -80,
      },
    ]
    const summary = aggregateWeekdayHeatmap(trades)
    assert.equal(summary.points.length, 7)
    const fri = summary.points.find((p) => p.label === "Fri")
    const sat = summary.points.find((p) => p.label === "Sat")
    assert.equal(fri?.tradeCount ?? 0, 1)
    assert.equal(fri?.value, 200)
    assert.equal(sat?.tradeCount ?? 0, 1)
    assert.equal(sat?.value, -80)
    assert.equal(summary.hasActivity, true)
  })

  it("excludes trades without priced P&L", () => {
    const summary = aggregateWeekdayHeatmap([
      { entry_time: "2026-09-02T10:00:00-04:00", pnl: null },
      { entry_time: "2026-09-02T11:00:00-04:00", pnl: "" },
    ])
    assert.equal(summary.hasActivity, false)
    assert.equal(summary.points.every((p) => p.tradeCount === 0), true)
  })

  it("counts breakeven in trade count but not in win rate numerator", () => {
    const summary = aggregateWeekdayHeatmap([
      { entry_time: "2026-09-02T10:00:00-04:00", pnl: 0 },
      { entry_time: "2026-09-02T11:00:00-04:00", pnl: 100 },
    ])
    const wed = summary.points.find((p) => p.label === "Wed")
    assert.equal(wed?.tradeCount, 2)
    assert.equal(wed?.winRate, 50)
  })

  it("shows hourly chart with a single active hour", () => {
    const summary = aggregateHourHeatmap([
      { entry_time: "2026-09-02T10:15:00-04:00", pnl: 42 },
      { entry_time: "2026-09-03T10:30:00-04:00", pnl: 18 },
    ])
    assert.equal(summary.hasHourActivity, true)
    assert.equal(summary.points.length, 24)
    assert.equal(summary.points[10]?.value, 60)
    assert.equal(summary.points[10]?.tradeCount, 2)
    assert.equal(summary.bestHour, 10)
    assert.equal(summary.worstHour, null)
  })

  it("does not bucket hour without entry time", () => {
    const summary = aggregateHourHeatmap([
      { exit_time: "2026-09-02T10:00:00-04:00", pnl: 100 },
      { created_at: "2026-09-02T12:00:00Z", pnl: 50 },
    ])
    assert.equal(summary.hasHourActivity, false)
  })

  it("pairs time-only entry with created_at EST calendar date", () => {
    assert.equal(
      entryHourETFromTrade({
        entry_time: "09:30",
        created_at: "2026-03-10T15:00:00Z",
        pnl: 1,
      }),
      9
    )
  })

  it("matches drilldown filters", () => {
    const trade = {
      entry_time: "2026-09-02T10:00:00-04:00",
      pnl: 1,
    }
    const weekday = futuresCalendarWeekdayFromEntryTrade(trade)
    assert.equal(weekday, calendarWeekdayForHeatmapLabel("Wed"))
    assert.equal(tradeMatchesFuturesWeekdayHeatmapLabel(trade, "Wed"), true)
    assert.equal(tradeMatchesEntryHourET(trade, 10), true)
    assert.equal(tradeMatchesEntryHourET(trade, 11), false)
  })
})