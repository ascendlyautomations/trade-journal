import type { AnalyticsDashboardMetricsWireV1 } from "../backendV2/analyticsDashboardV3Contracts.ts"
import { flexNum } from "../backendV2/analyticsDashboardV3Contracts.ts"
import type { DailyStatsIngredients } from "./tradeDailyStatsMetrics.ts"

export function metricsWireToIngredients(
  m: AnalyticsDashboardMetricsWireV1
): DailyStatsIngredients {
  return {
    trade_count: m.trade_count,
    win_count: m.win_count,
    loss_count: m.loss_count,
    breakeven_count: m.breakeven_count,
    net_pnl: flexNum(m.net_pnl) ?? 0,
    gross_profit: flexNum(m.gross_profit) ?? 0,
    gross_loss: flexNum(m.gross_loss) ?? 0,
    long_count: m.long_count,
    long_pnl: flexNum(m.long_pnl) ?? 0,
    short_count: m.short_count,
    short_pnl: flexNum(m.short_pnl) ?? 0,
    sum_rr: flexNum(m.sum_rr) ?? 0,
    rr_count: m.rr_count,
    sum_hold_seconds: flexNum(m.sum_hold_seconds) ?? 0,
    hold_count: m.hold_count,
    largest_win: flexNum(m.largest_win ?? null),
    largest_loss: flexNum(m.largest_loss ?? null),
  }
}

export function mergeDailyStatsIngredients(
  parts: readonly DailyStatsIngredients[]
): DailyStatsIngredients {
  const out: DailyStatsIngredients = {
    trade_count: 0,
    win_count: 0,
    loss_count: 0,
    breakeven_count: 0,
    net_pnl: 0,
    gross_profit: 0,
    gross_loss: 0,
    long_count: 0,
    long_pnl: 0,
    short_count: 0,
    short_pnl: 0,
    sum_rr: 0,
    rr_count: 0,
    sum_hold_seconds: 0,
    hold_count: 0,
    largest_win: null,
    largest_loss: null,
  }
  for (const p of parts) {
    out.trade_count += p.trade_count
    out.win_count += p.win_count
    out.loss_count += p.loss_count
    out.breakeven_count += p.breakeven_count
    out.net_pnl += p.net_pnl
    out.gross_profit += p.gross_profit
    out.gross_loss += p.gross_loss
    out.long_count += p.long_count
    out.long_pnl += p.long_pnl
    out.short_count += p.short_count
    out.short_pnl += p.short_pnl
    out.sum_rr += p.sum_rr
    out.rr_count += p.rr_count
    out.sum_hold_seconds += p.sum_hold_seconds
    out.hold_count += p.hold_count
    if (p.largest_win != null) {
      out.largest_win =
        out.largest_win == null
          ? p.largest_win
          : Math.max(out.largest_win, p.largest_win)
    }
    if (p.largest_loss != null) {
      out.largest_loss =
        out.largest_loss == null
          ? p.largest_loss
          : Math.min(out.largest_loss, p.largest_loss)
    }
  }
  return out
}

export function ingredientsToMetricsWire(
  ing: DailyStatsIngredients
): AnalyticsDashboardMetricsWireV1 {
  return {
    trade_count: ing.trade_count,
    win_count: ing.win_count,
    loss_count: ing.loss_count,
    breakeven_count: ing.breakeven_count,
    net_pnl: ing.net_pnl,
    gross_profit: ing.gross_profit,
    gross_loss: ing.gross_loss,
    long_count: ing.long_count,
    long_pnl: ing.long_pnl,
    short_count: ing.short_count,
    short_pnl: ing.short_pnl,
    sum_rr: ing.sum_rr,
    rr_count: ing.rr_count,
    sum_hold_seconds: ing.sum_hold_seconds,
    hold_count: ing.hold_count,
    largest_win: ing.largest_win,
    largest_loss: ing.largest_loss,
  }
}