import { knownPnl } from "../analytics/knownPnl.ts"

export type LegacyWebPricedMetrics = {
  totalTrades: number
  pricedCount: number
  winCount: number
  lossCount: number
  breakevenCount: number
  winRatePct: number
  totalPnL: number
}

/** Legacy client dashboard win-rate denominator: priced (non-null finite) P&L only. */
export function legacyWebPricedMetrics(
  trades: readonly { pnl?: unknown }[]
): LegacyWebPricedMetrics {
  const priced: number[] = []
  for (const trade of trades) {
    const pnl = knownPnl(trade.pnl)
    if (pnl != null) priced.push(pnl)
  }
  const wins = priced.filter((p) => p > 0)
  const losses = priced.filter((p) => p < 0)
  const breakeven = priced.filter((p) => p === 0)
  const totalPnL = priced.reduce((sum, p) => sum + p, 0)
  const winRatePct = priced.length ? (wins.length / priced.length) * 100 : 0
  return {
    totalTrades: trades.length,
    pricedCount: priced.length,
    winCount: wins.length,
    lossCount: losses.length,
    breakevenCount: breakeven.length,
    winRatePct,
    totalPnL,
  }
}