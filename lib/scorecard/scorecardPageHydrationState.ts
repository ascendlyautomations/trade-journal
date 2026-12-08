/** Pure helpers for scorecard page loading gates (unit-tested). */

export function resolveScorecardTradesFetchLoading(input: {
  useV2ScopedTrades: boolean
  scopedV2Loading: boolean
  cacheTradesLoading: boolean
}): boolean {
  return input.useV2ScopedTrades
    ? input.scopedV2Loading
    : input.cacheTradesLoading
}

export function shouldAwaitScorecardHydration(input: {
  tradesFetchLoading: boolean
  accountsLoading: boolean
  accountCount: number
  scorecardReady: boolean
  hasStaleSnapshot: boolean
}): boolean {
  const accountsPending = input.accountsLoading && input.accountCount === 0
  return (
    input.tradesFetchLoading ||
    accountsPending ||
    (!input.scorecardReady && !input.hasStaleSnapshot)
  )
}