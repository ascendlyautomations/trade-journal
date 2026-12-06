import {
  aggregatePresets,
  type AnalyticsDashboardBootstrapV3,
  type AnalyticsDashboardMetricsWireV1,
  type AnalyticsDashboardPresetBundleV1,
} from "@/lib/backendV2/analyticsDashboardV3Contracts"
import { dashboardTimeFilterToV3Preset } from "@/lib/analytics/dashboardTimeFilterToV3Preset"
import {
  filterAnalyticsDailyRows,
  type AnalyticsDailyStatRowV1,
} from "@/lib/analytics/calendarAnalyticsAggregator"
import {
  ingredientsToMetricsWire,
  mergeDailyStatsIngredients,
  metricsWireToIngredients,
} from "@/lib/analytics/dailyStatsIngredientsMerge"
import { dashboardScopeCivilDateBounds } from "@/lib/analytics/dashboardScopeDateBounds"
import { isCopyTradingAccountFilter } from "@/lib/analytics/dashboardTimeFilterToV3Preset"
import { resolveCalendarV2RpcMode } from "@/lib/analytics/calendarAnalyticsAggregator"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"

export function mergeCopyGroupPresetMetrics(
  bootstrap: AnalyticsDashboardBootstrapV3,
  accountIds: readonly string[],
  presetKey: string
): AnalyticsDashboardMetricsWireV1 | null {
  const rows = bootstrap.data.account_preset_metrics ?? []
  const parts = accountIds
    .map((id) => rows.find((r) => r.account_id === id)?.presets?.[presetKey]?.metrics)
    .filter(Boolean)
    .map((m) => metricsWireToIngredients(m!))
  if (parts.length === 0) return null
  return ingredientsToMetricsWire(mergeDailyStatsIngredients(parts))
}

export function presetBundleFromDailyRows(input: {
  rows: readonly AnalyticsDailyStatRowV1[]
  start: string
  end: string
  presetKey: string
}): AnalyticsDashboardPresetBundleV1 {
  const parts = input.rows.map((row) =>
    metricsWireToIngredients({
      trade_count: row.trade_count ?? 0,
      win_count: row.win_count ?? 0,
      loss_count: row.loss_count ?? 0,
      breakeven_count: row.breakeven_count ?? 0,
      net_pnl: row.net_pnl as AnalyticsDashboardMetricsWireV1["net_pnl"],
      gross_profit: row.gross_profit as AnalyticsDashboardMetricsWireV1["gross_profit"],
      gross_loss: row.gross_loss as AnalyticsDashboardMetricsWireV1["gross_loss"],
      long_count: row.long_count ?? 0,
      long_pnl: row.long_pnl as AnalyticsDashboardMetricsWireV1["long_pnl"],
      short_count: row.short_count ?? 0,
      short_pnl: row.short_pnl as AnalyticsDashboardMetricsWireV1["short_pnl"],
      sum_rr: row.sum_rr as AnalyticsDashboardMetricsWireV1["sum_rr"],
      rr_count: row.rr_count ?? 0,
      sum_hold_seconds:
        row.sum_hold_seconds as AnalyticsDashboardMetricsWireV1["sum_hold_seconds"],
      hold_count: row.hold_count ?? 0,
      largest_win: row.largest_win as AnalyticsDashboardMetricsWireV1["largest_win"],
      largest_loss: row.largest_loss as AnalyticsDashboardMetricsWireV1["largest_loss"],
    })
  )
  const ing = mergeDailyStatsIngredients(parts)
  return {
    preset: input.presetKey,
    start: input.start,
    end: input.end,
    metrics: ingredientsToMetricsWire(ing),
    equity: { points: [], max_drawdown: 0, current_equity: 0 },
    distributions: {},
    insights: [],
  }
}

export function resolveDashboardScopePresetBundle(input: {
  bootstrap: AnalyticsDashboardBootstrapV3
  accountFilter: string
  timeFilter: string
  accountTypeFilter: string
  customRangeStart: string
  customRangeEnd: string
  selectedDate: string
  copyGroupAccountIds: readonly string[] | null
  dailyRows?: readonly AnalyticsDailyStatRowV1[] | null
}): AnalyticsDashboardPresetBundleV1 | null {
  const presetKey = dashboardTimeFilterToV3Preset(input.timeFilter)
  const presets = aggregatePresets(input.bootstrap)

  if (input.dailyRows) {
    const bounds = dashboardScopeCivilDateBounds({
      timeFilter: input.timeFilter,
      customRangeStart: input.customRangeStart,
      customRangeEnd: input.customRangeEnd,
      selectedDate: input.selectedDate,
      presetBundle: presets[presetKey] ?? null,
    })
    if (!bounds) return null
    return presetBundleFromDailyRows({
      rows: input.dailyRows,
      start: bounds.start,
      end: bounds.end,
      presetKey,
    })
  }

  if (isCopyTradingAccountFilter(input.accountFilter)) {
    const ids =
      input.accountFilter === "copy_all"
        ? (input.copyGroupAccountIds ?? [])
        : (input.copyGroupAccountIds ?? [])
    if (!ids.length) return null
    const merged = mergeCopyGroupPresetMetrics(input.bootstrap, ids, presetKey)
    if (!merged) return null
    const base = presets[presetKey]
    return {
      preset: presetKey,
      start: base?.start ?? "",
      end: base?.end ?? "",
      metrics: merged,
      equity: { points: [], max_drawdown: 0, current_equity: 0 },
      distributions: {},
      insights: [],
    }
  }

  if (input.accountFilter !== "all") {
    const row = input.bootstrap.data.account_preset_metrics?.find(
      (r) => r.account_id === input.accountFilter
    )
    const metricsPreset = row?.presets?.[presetKey]
    if (!metricsPreset) return null
    return {
      preset: metricsPreset.preset,
      start: metricsPreset.start,
      end: metricsPreset.end,
      metrics: metricsPreset.metrics,
      equity: { points: [], max_drawdown: 0, current_equity: 0 },
      distributions: {},
      insights: [],
    }
  }

  const base = presets[presetKey]
  return base ?? null
}

export function filterDailyRowsForDashboardScope(
  rows: readonly AnalyticsDailyStatRowV1[],
  input: {
    accountFilter: string
    accountTypeFilter: string
    accountShowInDropdowns?: Record<string, boolean>
    copyGroups?: readonly CopyTradingGroup[]
  }
): AnalyticsDailyStatRowV1[] {
  const selectedMode =
    input.accountTypeFilter !== "all"
      ? resolveCalendarV2RpcMode(input.accountTypeFilter) ?? input.accountTypeFilter
      : "all"

  return filterAnalyticsDailyRows(rows, {
    accountFilter: input.accountFilter,
    selectedMode,
    accountShowInDropdowns: input.accountShowInDropdowns,
    copyGroups: input.copyGroups,
  })
}