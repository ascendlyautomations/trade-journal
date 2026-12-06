import type { AnalyticsDashboardBootstrapV3 } from "./analyticsDashboardV3Contracts.ts"

type Entry = {
  userId: string
  bootstrap: AnalyticsDashboardBootstrapV3
  fetchedAt: number
}

const GLOBAL_KEY = "__tradetraxs_analytics_dashboard_v3_cache__" as const

function store(): { entry: Entry | null } {
  const g = globalThis as typeof globalThis & {
    [GLOBAL_KEY]?: { entry: Entry | null }
  }
  if (!g[GLOBAL_KEY]) g[GLOBAL_KEY] = { entry: null }
  return g[GLOBAL_KEY]
}

export function readAnalyticsDashboardV3Cache(
  userId: string | null | undefined
): AnalyticsDashboardBootstrapV3 | null {
  const e = store().entry
  if (!userId || !e || e.userId !== userId) return null
  return e.bootstrap
}

export function writeAnalyticsDashboardV3Cache(
  userId: string,
  bootstrap: AnalyticsDashboardBootstrapV3
): void {
  store().entry = { userId, bootstrap, fetchedAt: Date.now() }
}

export function clearAnalyticsDashboardV3Cache(): void {
  store().entry = null
}

export function invalidateAnalyticsDashboardV3Cache(userId?: string): void {
  const e = store().entry
  if (!userId || (e && e.userId === userId)) {
    store().entry = null
  }
}