import assert from "node:assert/strict"
import test from "node:test"
import {
  filterPropFirmDailyRowsForTimeScope,
  filterPropFirmTradesForTimeScope,
  PROP_FIRM_DEFAULT_TIME_SCOPE,
  propFirmTimeframeSelectValue,
} from "./propFirmAnalyticsScope.ts"
import type { PropfirmTrade } from "./propfirmMetrics.ts"

test("timeframe select defaults to all", () => {
  assert.equal(
    propFirmTimeframeSelectValue(PROP_FIRM_DEFAULT_TIME_SCOPE),
    "all"
  )
})

test("all time leaves trades unchanged", () => {
  const trades: PropfirmTrade[] = [
    { trade_date: "2024-06-01", pnl: 10 },
    { trade_date: "2025-01-01", pnl: -5 },
  ]
  assert.equal(
    filterPropFirmTradesForTimeScope(trades, PROP_FIRM_DEFAULT_TIME_SCOPE).length,
    2
  )
})

test("custom range filters trades by trade_date", () => {
  const trades: PropfirmTrade[] = [
    { trade_date: "2024-05-01", pnl: 1 },
    { trade_date: "2024-06-03", pnl: 2 },
  ]
  const scoped = filterPropFirmTradesForTimeScope(trades, {
    timeFilter: "custom",
    selectedDate: "",
    customRangeStart: "2024-06-01",
    customRangeEnd: "2024-06-30",
  })
  assert.equal(scoped.length, 1)
  assert.equal(scoped[0]?.pnl, 2)
})

test("daily rows respect civil bounds from custom range", () => {
  const rows: [string, number][] = [
    ["2024-05-30", 1],
    ["2024-06-02", 2],
    ["2024-06-10", 3],
  ]
  const filtered = filterPropFirmDailyRowsForTimeScope(rows, {
    timeFilter: "custom",
    selectedDate: "",
    customRangeStart: "2024-06-01",
    customRangeEnd: "2024-06-05",
  })
  assert.deepEqual(filtered.map(([d]) => d), ["2024-06-02"])
})