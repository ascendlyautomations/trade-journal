/** Whether the Trades page should show the full-list skeleton (not inline empty state). */
export function resolveTradesPageShowLoadingSkeleton(input: {
  /** True only for the first load of the active query (not background refresh). */
  tradesInitialLoading: boolean
  tradesLoadError: string | null
}): boolean {
  return input.tradesInitialLoading && !input.tradesLoadError
}

/** Journal likely has trades — used for empty-state copy, not loading gates. */
export function tradesPageJournalHasTradesForEmptyUi(input: {
  currentTradeCount: number
  journalWindowTradeCount: number
  journalWindowLoaded: boolean
}): boolean {
  if (input.currentTradeCount > 0) return true
  return input.journalWindowLoaded && input.journalWindowTradeCount > 0
}