/**
 * Shared Recharts theme for dark navy surfaces.
 * Tick/label colors use `--tt-chart-tick` / `--tt-text-muted` on authenticated dark/light.
 * Aligns with Prop Firm / Explore text hierarchy without inventing new palette hues.
 */

import {
  READABLE_CHART_GRID,
  READABLE_CHART_TICK,
  READABLE_CHART_TOOLTIP_BG,
  READABLE_CHART_TOOLTIP_BORDER,
  READABLE_CHART_TOOLTIP_ITEM,
  READABLE_CHART_TOOLTIP_LABEL,
} from "@/lib/readableTextStyles"

export {
  READABLE_CHART_GRID,
  READABLE_CHART_TICK,
  READABLE_CHART_TOOLTIP_BG,
  READABLE_CHART_TOOLTIP_BORDER,
  READABLE_CHART_TOOLTIP_ITEM,
  READABLE_CHART_TOOLTIP_LABEL,
}

/** Axis stroke + tick fill for XAxis / YAxis. */
export function chartAxisTick(fontSize: number) {
  return {
    stroke: "var(--tt-chart-grid, #334155)",
    tick: { fill: "var(--tt-chart-tick, #cbd5e1)", fontSize },
  }
}

/** Shared dark tooltip chrome for Recharts Tooltip. */
export const chartTooltipStyles = {
  contentStyle: {
    backgroundColor: "var(--tt-chart-tooltip-bg, var(--tt-surface))",
    border: "1px solid var(--tt-chart-tooltip-border, var(--tt-border))",
    borderRadius: "8px",
    color: "var(--tt-chart-tooltip-text, var(--tt-text))",
  },
  labelStyle: {
    color: "var(--tt-text-muted, var(--chart-tooltip-label))",
  },
  itemStyle: {
    color: "var(--tt-chart-tooltip-text, var(--tt-text))",
  },
} as const

export const chartCartesianGridProps = {
  stroke: "var(--tt-chart-grid, #334155)",
} as const

/** Semantic series strokes — respect custom positive/negative/accent tokens. */
export const chartStrokePositive =
  "var(--tt-chart-positive, var(--tt-positive, #22c55e))"
export const chartStrokeNegative =
  "var(--tt-chart-negative, var(--tt-negative, #ef4444))"
export const chartStrokeAccent =
  "var(--tt-chart-series-secondary, var(--tt-accent, #38bdf8))"
export const chartStrokeEquity =
  "var(--chart-equity, var(--tt-chart-positive, var(--tt-positive)))"

export function chartBarFillForSignedValue(value: number): string {
  return value >= 0 ? chartStrokePositive : chartStrokeNegative
}

export function chartBarFillCategorical(): string {
  return chartStrokeAccent
}

export const chartReferenceNegativeLabelFill =
  "var(--tt-negative, #f87171)"
