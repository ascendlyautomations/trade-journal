const GLOBAL_KEY = "__tradetraxs_trades_list_v2_epoch__" as const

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

export function bumpTradesListV2Invalidation(userId?: string): void {
  const s = store()
  s.epoch += 1
  s.userId = userId ?? s.userId
}