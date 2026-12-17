import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { loadParityFixtureV1Bundle } from "./loadParityFixtureV1.ts"
import { legacyWebPricedMetrics } from "./legacyWebPricedMetrics.ts"
import { calendarSemanticsForTrade } from "./evaluateCalendarSemantics.ts"
import type { ParityFixtureCase } from "./parityFixtureV1Types.ts"

function assertClose(actual: number, expected: number, label: string) {
  if (Math.abs(actual - expected) > 1e-9) {
    assert.fail(`${label}: expected ${expected}, got ${actual}`)
  }
}

function runLegacyExpectations(testCase: ParityFixtureCase) {
  const block = testCase.expected.legacy_web_dashboard
  if (!block) return
  const actual = legacyWebPricedMetrics(testCase.trades)
  const target = block.values
  assert.equal(actual.totalTrades, target.totalTrades, testCase.id)
  assert.equal(actual.pricedCount, target.pricedCount, testCase.id)
  assert.equal(actual.winCount, target.winCount, testCase.id)
  assert.equal(actual.lossCount, target.lossCount, testCase.id)
  assert.equal(actual.breakevenCount, target.breakevenCount, testCase.id)
  assertClose(actual.winRatePct, target.winRatePct, `${testCase.id}.winRatePct`)
  assertClose(actual.totalPnL, target.totalPnL, `${testCase.id}.totalPnL`)
}

function runCalendarExpectations(testCase: ParityFixtureCase) {
  const block = testCase.expected.calendar_semantics
  if (!block) return
  const trade = testCase.trades[0]
  if (!trade) return
  const actual = calendarSemanticsForTrade(trade)
  const target = block.values
  assert.equal(actual.analytics_calendar_day, target.analytics_calendar_day)
  assert.equal(
    actual.analytics_legacy_trading_day,
    target.analytics_legacy_trading_day
  )
  if (target.propfirm_trading_day != null) {
    assert.equal(actual.propfirm_trading_day, target.propfirm_trading_day)
  }
}

describe("PARITY_FIXTURE_V1 bundle", () => {
  const bundle = loadParityFixtureV1Bundle()

  it("loads baseline cases", () => {
    assert.ok(bundle.cases.length >= 10)
  })

  for (const testCase of bundle.cases) {
    it(`${testCase.id}: legacy_web_dashboard`, () => {
      if (!testCase.expected.legacy_web_dashboard) return
      runLegacyExpectations(testCase)
    })

    it(`${testCase.id}: calendar_semantics`, () => {
      if (!testCase.expected.calendar_semantics) return
      runCalendarExpectations(testCase)
    })

    if (testCase.expected.sql_trade_daily_stats?.status === "pending_approval") {
      it(`${testCase.id}: sql expectations documented only`, () => {
        const block = testCase.expected.sql_trade_daily_stats!
        assert.ok(block.notes?.trim())
        assert.ok(block.proposed)
      })
    }
  }
})