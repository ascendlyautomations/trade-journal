import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  buildCalendarDailyDataForMonth,
  collectCalendarTradesForYear,
  prepareTradesForCalendarAggregation,
} from "./calendarTradeAggregation.ts"
import { computePeriodTradeStats } from "./periodTradeStats.ts"
import { COPY_TRADING_ALL_FILTER_KEY } from "./tradeAccountSelection.ts"
import { buildAccountFilterKeyFromRow } from "./tradeAccountDisplay.ts"

describe("prepareTradesForCalendarAggregation copy dedupe", () => {
  it("dedupes copy-traded sibling rows for copy-trading-all scope", () => {
    const shared = {
      user_id: "user-1",
      source_account_id: "acc-src",
      mode: "copy_traded",
      trade_mode: "copy_traded",
      ticker: "NQ",
      pnl: 100,
      entry_time: "2026-06-01T10:00:00.000Z",
      exit_time: "2026-06-01T12:00:00.000Z",
      copied_account_ids: ["acc-copy"],
    }
    const trades = [
      { id: "a", account_id: "acc-src", ...shared },
      { id: "b", account_id: "acc-copy", ...shared },
    ]
    const scoped = prepareTradesForCalendarAggregation(trades, {
      accountFilter: COPY_TRADING_ALL_FILTER_KEY,
      selectedMode: "all",
      accountById: {},
      copyTradingAllAccountIds: ["acc-src", "acc-copy"],
    })
    assert.equal(scoped.length, 1)
  })

  it("does not dedupe when a single account filter is selected", () => {
    const trades = [
      { id: "1", account_id: "acct-a", mode: "live", pnl: 10, exit_time: "2026-06-02T10:00:00.000Z" },
      { id: "2", account_id: "acct-b", mode: "live", pnl: 20, exit_time: "2026-06-02T11:00:00.000Z" },
    ]
    const accountA = { id: "acct-a", name: "A", account_size: "50k" }
    const scoped = prepareTradesForCalendarAggregation(trades, {
      accountFilter: buildAccountFilterKeyFromRow(accountA),
      selectedMode: "all",
      accountById: { "acct-a": accountA },
    })
    assert.equal(scoped.length, 1)
    assert.equal(scoped[0].id, "1")
  })
})

describe("buildCalendarDailyDataForMonth", () => {
  it("buckets trades on futures trading day after 6pm Eastern", () => {
    const trades = [
      {
        pnl: 50,
        exit_time: "2026-01-15T23:30:00.000Z",
      },
    ]
    const daily = buildCalendarDailyDataForMonth(trades, 2026, 0)
    const dayKeys = Object.keys(daily)
    assert.ok(dayKeys.length >= 1)
    const day = Number(dayKeys[0])
    assert.equal(daily[day].pnl, 50)
    assert.equal(daily[day].outcome, "win")
  })

  it("marks breakeven days distinctly from empty days", () => {
    const trades = [
      { pnl: 0, exit_time: "2026-03-10T15:00:00.000Z" },
    ]
    const daily = buildCalendarDailyDataForMonth(trades, 2026, 2)
    assert.equal(daily[10].outcome, "breakeven")
    assert.equal(daily[10].tradeCount, 1)
  })
})

describe("collectCalendarTradesForYear", () => {
  it("feeds full-year trades into period stats (not month averages)", () => {
    const trades = [
      { pnl: 100, exit_time: "2026-01-15T15:00:00.000Z" },
      { pnl: -40, exit_time: "2026-02-12T15:00:00.000Z" },
      { pnl: 60, exit_time: "2026-03-05T15:00:00.000Z" },
    ]
    const janDaily = buildCalendarDailyDataForMonth(trades, 2026, 0)
    const janTrades = Object.values(janDaily).flatMap((d) => d.trades)
    const janPnls = Object.values(janDaily).map((d) => d.pnl)
    const monthStats = computePeriodTradeStats(janTrades, { dailyPnls: janPnls })

    const yearScope = collectCalendarTradesForYear(trades, 2026)
    const yearStats = computePeriodTradeStats(yearScope.trades, {
      dailyPnls: yearScope.dailyPnls,
    })

    assert.equal(yearScope.trades.length, 3)
    assert.equal(yearStats.totalTrades, 3)
    assert.equal(yearStats.totalPnl, 120)
    assert.equal(monthStats.totalTrades, 1)
    assert.notEqual(yearStats.winRate, monthStats.winRate)
  })
})