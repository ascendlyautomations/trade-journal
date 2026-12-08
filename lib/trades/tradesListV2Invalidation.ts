import {
  clearTradesListV2SessionCacheAll,
  clearTradesListV2SessionCacheForUser,
} from "./tradesListV2SessionCache.ts"

const GLOBAL_KEY = "__tradetraxs_trades_list_v2_epoch__" as const

const listeners = new Set<() => void>()

function store(): { epoch: number; userId: string | null } {
  const g = globalThis as typeof globalThis & {
    [GLOBAL_KEY]?: { epoch: number; userId: string | null }
  }
  if (!g[GLOBAL_KEY]) g[GLOBAL_KEY] = { epoch: 0, userId: null }
  return g[GLOBAL_KEY]
}

export function tradesListV2InvalidationEpoch(): number {
  return store().epoch
}

export function subscribeTradesListV2Invalidation(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function bumpTradesListV2Invalidation(userId?: string): void {
  const s = store()
  s.epoch += 1
  s.userId = userId ?? s.userId
  if (userId) clearTradesListV2SessionCacheForUser(userId)
  else clearTradesListV2SessionCacheAll()
  listeners.forEach((l) => l())
}