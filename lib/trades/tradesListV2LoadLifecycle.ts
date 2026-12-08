import type { TradesListV2SessionCacheEntry } from "./tradesListV2SessionCache.ts"

/** Full-list skeleton only before the active query has ever completed successfully. */
export function resolveTradesListV2InitialLoading(input: {
  activeQueryKey: string
  settledQueryKey: string | null
  fetching: boolean
}): boolean {
  if (!input.fetching) return false
  return input.settledQueryKey !== input.activeQueryKey
}

export function applyTradesListV2SessionCache(
  queryKey: string,
  cached: TradesListV2SessionCacheEntry | undefined
): {
  rows: Record<string, unknown>[]
  hasMore: boolean
  cursor: string | null
  settledQueryKey: string | null
} {
  if (!cached) {
    return { rows: [], hasMore: false, cursor: null, settledQueryKey: null }
  }
  return {
    rows: cached.rows,
    hasMore: cached.hasMore,
    cursor: cached.cursor,
    settledQueryKey: queryKey,
  }
}