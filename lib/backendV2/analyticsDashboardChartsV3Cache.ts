import type { AnalyticsDashboardChartsPresetMapWire } from "./analyticsDashboardV3Contracts.ts"

type Entry = {
  userId: string
  revision: number
  scope: string
  presets: AnalyticsDashboardChartsPresetMapWire
}

const GLOBAL_KEY = "__tradetraxs_dashboard_charts_v3_cache__" as const

function store(): { entry: Entry | null } {
  const g = globalThis as typeof globalThis & {
    [GLOBAL_KEY]?: { entry: Entry | null }
  }
  if (!g[GLOBAL_KEY]) g[GLOBAL_KEY] = { entry: null }
  return g[GLOBAL_KEY]
}

export function readDashboardChartsV3Cache(
  userId: string,
  revision: number,
  scope: string
): AnalyticsDashboardChartsPresetMapWire | null {
  const e = store().entry
  if (!e || e.userId !== userId || e.revision !== revision || e.scope !== scope) {
    return null
  }
  return e.presets
}

export function writeDashboardChartsV3Cache(
  userId: string,
  revision: number,
  scope: string,
  presets: AnalyticsDashboardChartsPresetMapWire
): void {
  store().entry = { userId, revision, scope, presets }
}

export function clearDashboardChartsV3Cache(): void {
  store().entry = null
}