export type TradesListV2SessionCacheEntry = {
  rows: Record<string, unknown>[]
  hasMore: boolean
  cursor: string | null
}

const cache = new Map<string, TradesListV2SessionCacheEntry>()

export function getTradesListV2SessionCache(
  queryKey: string
): TradesListV2SessionCacheEntry | undefined {
  return cache.get(queryKey)
}

export function setTradesListV2SessionCache(
  queryKey: string,
  entry: TradesListV2SessionCacheEntry
): void {
  cache.set(queryKey, entry)
}

export function clearTradesListV2SessionCacheForUser(userId: string): void {
  const prefix = `${userId}|`
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) cache.delete(key)
  }
}

export function clearTradesListV2SessionCacheAll(): void {
  cache.clear()
}