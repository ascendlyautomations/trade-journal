import type { ActivityBootstrapV1 } from "./contracts.ts"
import { clearActivityBootstrapFlights } from "./activityBootstrapSingleFlight.ts"

type Entry = {
  key: string
  userId: string
  bootstrap: ActivityBootstrapV1
  fetchedAt: number
}

const GLOBAL_KEY = Symbol.for("tradetraxs.activityBootstrap.cache")

type CacheStore = { byKey: Map<string, Entry> }

function store(): CacheStore {
  const g = globalThis as typeof globalThis & { [GLOBAL_KEY]?: CacheStore }
  if (!g[GLOBAL_KEY]) g[GLOBAL_KEY] = { byKey: new Map() }
  return g[GLOBAL_KEY]
}

export function activityBootstrapCacheKey(input: {
  userId: string
  cursor?: string | null
  filterKey: string
}): string {
  const cursor = input.cursor?.trim() || ""
  return `${input.userId}|${cursor}|${input.filterKey}`
}

export function readActivityBootstrapCache(key: string): ActivityBootstrapV1 | null {
  return store().byKey.get(key)?.bootstrap ?? null
}

export function writeActivityBootstrapCache(
  key: string,
  userId: string,
  bootstrap: ActivityBootstrapV1
): void {
  store().byKey.set(key, {
    key,
    userId,
    bootstrap,
    fetchedAt: Date.now(),
  })
}

export function clearActivityBootstrapCache(userId?: string | null): void {
  if (userId) {
    const s = store()
    for (const [k, entry] of s.byKey) {
      if (entry.userId === userId) s.byKey.delete(k)
    }
    clearActivityBootstrapFlights(userId)
    return
  }
  store().byKey.clear()
  clearActivityBootstrapFlights()
}