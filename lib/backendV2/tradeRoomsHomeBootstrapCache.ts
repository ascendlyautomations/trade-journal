import type { TradeRoomsHomeBootstrapV1 } from "./tradeRoomsHomeContracts.ts"
import { clearTradeRoomsHomeBootstrapFlights } from "./tradeRoomsHomeBootstrapSingleFlight.ts"

type Entry = {
  key: string
  userId: string
  bootstrap: TradeRoomsHomeBootstrapV1
  fetchedAt: number
}

const GLOBAL_KEY = Symbol.for("tradetraxs.tradeRoomsHomeBootstrap.cache")

type CacheStore = { byKey: Map<string, Entry> }

function store(): CacheStore {
  const g = globalThis as typeof globalThis & { [GLOBAL_KEY]?: CacheStore }
  if (!g[GLOBAL_KEY]) g[GLOBAL_KEY] = { byKey: new Map() }
  return g[GLOBAL_KEY]
}

export function tradeRoomsHomeBootstrapCacheKey(input: {
  userId: string
  scope: string
  category?: string | null
  suggestedCursor?: string | null
  popularCursor?: string | null
}): string {
  const cat = input.category?.trim() || ""
  const sug = input.suggestedCursor?.trim() || ""
  const pop = input.popularCursor?.trim() || ""
  return `${input.userId}|${input.scope}|${cat}|${sug}|${pop}`
}

export function readTradeRoomsHomeBootstrapCache(
  key: string
): TradeRoomsHomeBootstrapV1 | null {
  return store().byKey.get(key)?.bootstrap ?? null
}

export function writeTradeRoomsHomeBootstrapCache(
  key: string,
  userId: string,
  bootstrap: TradeRoomsHomeBootstrapV1
): void {
  store().byKey.set(key, {
    key,
    userId,
    bootstrap,
    fetchedAt: Date.now(),
  })
}

export function clearTradeRoomsHomeBootstrapCache(userId?: string | null): void {
  if (userId) {
    const s = store()
    for (const [k, entry] of s.byKey) {
      if (entry.userId === userId) s.byKey.delete(k)
    }
    clearTradeRoomsHomeBootstrapFlights(userId)
    return
  }
  store().byKey.clear()
  clearTradeRoomsHomeBootstrapFlights()
}