import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { mergeDailyStatsIngredients } from "./dailyStatsIngredientsMerge.ts"

describe("mergeDailyStatsIngredients", () => {
  it("sums counts and takes extrema for largest win/loss", () => {
    const merged = mergeDailyStatsIngredients([
      {
        trade_count: 10,
        win_count: 6,
        loss_count: 4,
        breakeven_count: 0,
        net_pnl: 100,
        gross_profit: 200,
        gross_loss: -100,
        long_count: 5,
        long_pnl: 50,
        short_count: 5,
        short_pnl: 50,
        sum_rr: 3,
        rr_count: 10,
        sum_hold_seconds: 1000,
        hold_count: 10,
        largest_win: 50,
        largest_loss: -30,
      },
      {
        trade_count: 5,
        win_count: 2,
        loss_count: 3,
        breakeven_count: 0,
        net_pnl: -25,
        gross_profit: 40,
        gross_loss: -65,
        long_count: 2,
        long_pnl: -10,
        short_count: 3,
        short_pnl: -15,
        sum_rr: 1,
        rr_count: 5,
        sum_hold_seconds: 500,
        hold_count: 5,
        largest_win: 80,
        largest_loss: -50,
      },
    ])
    assert.equal(merged.trade_count, 15)
    assert.equal(merged.net_pnl, 75)
    assert.equal(merged.largest_win, 80)
    assert.equal(merged.largest_loss, -50)
  })

  it("does not double-count when merging distinct account presets", () => {
    const a = mergeDailyStatsIngredients([
      {
        trade_count: 40,
        win_count: 20,
        loss_count: 20,
        breakeven_count: 0,
        net_pnl: 400,
        gross_profit: 600,
        gross_loss: -200,
        long_count: 20,
        long_pnl: 200,
        short_count: 20,
        short_pnl: 200,
        sum_rr: 2,
        rr_count: 40,
        sum_hold_seconds: 400,
        hold_count: 40,
        largest_win: 50,
        largest_loss: -20,
      },
      {
        trade_count: 47,
        win_count: 25,
        loss_count: 22,
        breakeven_count: 0,
        net_pnl: 6369.73,
        gross_profit: 7000,
        gross_loss: -630.27,
        long_count: 25,
        long_pnl: 3000,
        short_count: 22,
        short_pnl: 3369.73,
        sum_rr: 5,
        rr_count: 47,
        sum_hold_seconds: 500,
        hold_count: 47,
        largest_win: 250.5,
        largest_loss: -50,
      },
    ])
    assert.equal(a.trade_count, 87)
    assert.equal(Math.round(a.net_pnl * 100) / 100, 6769.73)
  })
})