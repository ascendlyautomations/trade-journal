import { knownPnl } from "@/lib/analytics/knownPnl"
import { computeMaxDrawdown } from "@/lib/dashboardMaxDrawdown"
import { compareDashboardTradesChronological } from "@/lib/dashboardTradeDate"

function computeProfitFactor(trades: readonly Record<string, unknown>[]): number | null {
  const priced = trades.flatMap((t) => {
    const pnl = knownPnl(t.pnl)
    return pnl == null ? [] : [pnl]
  })
  const grossProfit = priced.filter((p) => p > 0).reduce((s, p) => s + p, 0)
  const grossLoss = priced
    .filter((p) => p < 0)
    .reduce((s, p) => s + Math.abs(p), 0)
  if (grossLoss === 0) return null
  return grossProfit / grossLoss
}

/** Chronological scoped P&L equity summary (journal equity, not broker ledger). */
export function formatScopedEquityPerformanceForCoach(
  trades: readonly Record<string, unknown>[]
): string {
  const ordered = [...trades].sort(compareDashboardTradesChronological)
  const priced = ordered.flatMap((t) => {
    const pnl = knownPnl(t.pnl)
    return pnl == null ? [] : [{ t, pnl }]
  })

  if (priced.length === 0) {
    return "EQUITY (scoped journal P&L curve): No priced trades in scope."
  }

  let equity = 0
  let peak = 0
  let troughFromPeak = 0
  const points: string[] = []

  for (const { t, pnl } of priced) {
    equity += pnl
    if (equity > peak) peak = equity
    const dd = peak - equity
    if (dd > troughFromPeak) troughFromPeak = dd
    const label = String(t.trade_date ?? t.date ?? t.id ?? "").slice(0, 10)
    points.push(`${label}: cum P&L ${equity.toFixed(2)}`)
  }

  const maxDd = computeMaxDrawdown(ordered)
  const pf = computeProfitFactor(ordered)
  const tail = points.slice(-8)

  return [
    "EQUITY & DRAWDOWN (scoped chronological journal P&L, authoritative):",
    `Final cumulative P&L: ${equity.toFixed(2)}`,
    `Peak-to-trough max drawdown (engine): ${maxDd.toFixed(2)}`,
    `Peak-to-current drawdown from last peak: ${troughFromPeak.toFixed(2)}`,
    pf != null ? `Profit factor (scoped): ${pf.toFixed(2)}` : "Profit factor (scoped): n/a",
    "Recent equity checkpoints:",
    ...tail.map((p) => `  - ${p}`),
  ].join("\n")
}