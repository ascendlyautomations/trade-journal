/**
 * Per-trade request generation — drops stale analyze/follow-up responses after rapid trade switches.
 */
export type AnalystTradeRequestGuard = {
  beginTrade: (tradeId: string) => number
  isCurrent: (tradeId: string, generation: number) => boolean
  activeTradeId: () => string | null
}

export function createAnalystTradeRequestGuard(): AnalystTradeRequestGuard {
  let generation = 0
  let activeTradeId: string | null = null

  return {
    beginTrade(tradeId: string) {
      const id = tradeId.trim()
      activeTradeId = id
      generation += 1
      return generation
    },
    isCurrent(tradeId: string, gen: number) {
      return activeTradeId === tradeId.trim() && generation === gen
    },
    activeTradeId() {
      return activeTradeId
    },
  }
}