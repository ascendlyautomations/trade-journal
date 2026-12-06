import type { AnalyticsDailyRangeBootstrapV1 } from "./analyticsDashboardV3Contracts.ts"

export type AnalyticsDailyRangeCacheKey = string

export function analyticsDailyRangeCacheKey(parts: {
  userId: string
  start: string
  end: string
  accountId?: string
  mode?: string
  revision?: number
}): AnalyticsDailyRangeCacheKey {
  return [
    parts.userId,
    parts.start,
    parts.end,
    parts.accountId ?? "all",
    parts.mode ?? "all",
    String(parts.revision ?? "any"),
  ].join("|")
}

type Entry = {
  key: AnalyticsDailyRangeCacheKey
  payload: AnalyticsDailyRangeBootstrapV1
  fetchedAt: number
}

const GLOBAL_KEY = "__tradetraxs_analytics_daily_range_cache__" as const

function store(): { entries: Map<AnalyticsDailyRangeCacheKey, Entry> } {
  const g = globalThis as typeof globalThis & {
    [GLOBAL_KEY]?: { entries: Map<AnalyticsDailyRangeCacheKey, Entry> }
  }
  if (!g[GLOBAL_KEY]) g[GLOBAL_KEY] = { entries: new Map() }
  return g[GLOBAL_KEY]
}

export function readAnalyticsDailyRangeCache(
  key: AnalyticsDailyRangeCacheKey
): AnalyticsDailyRangeBootstrapV1 | null {
  return store().entries.get(key)?.payload ?? null
}

export function writeAnalyticsDailyRangeCache(
  key: AnalyticsDailyRangeCacheKey,
  payload: AnalyticsDailyRangeBootstrapV1
): void {
  store().entries.set(key, { key, payload, fetchedAt: Date.now() })
}

export function clearAnalyticsDailyRangeCache(userId?: string): void {
  const { entries } = store()
  if (!userId) {
    entries.clear()
    return
  }
  for (const key of entries.keys()) {
    if (key.startsWith(`${userId}|`)) entries.delete(key)
  }
}