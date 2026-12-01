export const DASHBOARD_CHART_ACTIVITY_EPSILON = 0.01

const HEATMAP_MIX_FLOOR_FALLBACK = 0.28

/** Appearance-specific minimum P/L mix on heatmaps (`--tt-chart-heatmap-mix-floor`). */
export function readHeatmapMixFloor(): number {
  if (typeof window === "undefined") return HEATMAP_MIX_FLOOR_FALLBACK
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue("--tt-chart-heatmap-mix-floor")
    .trim()
  const parsed = Number.parseFloat(raw)
  return Number.isFinite(parsed) ? parsed : HEATMAP_MIX_FLOOR_FALLBACK
}

export function chartBarIntensity(value: number, maxAbs: number): number {
  const ceiling = Math.max(Math.abs(maxAbs), 1)
  if (Math.abs(value) < DASHBOARD_CHART_ACTIVITY_EPSILON) return 0
  return Math.min(Math.abs(value) / ceiling, 1)
}

export function chartBarOpacity(value: number, maxAbs: number): number {
  const intensity = chartBarIntensity(value, maxAbs)
  if (intensity === 0) return 0
  return 0.25 + intensity * 0.65
}

export function chartTimelineBarHeight(
  value: number,
  maxAbs: number,
  plotHeight: number
): number {
  const intensity = chartBarIntensity(value, maxAbs)
  if (intensity === 0) return 3
  return Math.max(plotHeight * 0.14, plotHeight * intensity)
}