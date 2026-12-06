/** Prevents stale trading-rules save responses from overwriting newer drafts. */
export function createTradingRulesSaveGuard() {
  let generation = 0
  return {
    begin(): number {
      generation += 1
      return generation
    },
    isCurrent(token: number): boolean {
      return token === generation
    },
  }
}

export type TradingRulesSaveGuard = ReturnType<typeof createTradingRulesSaveGuard>