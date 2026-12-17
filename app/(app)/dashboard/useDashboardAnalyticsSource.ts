"use client"

import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { supabase } from "@/lib/supabaseClient"
import {
  useDashboardAnalytics,
  type DashboardAnalyticsResult,
  type UseDashboardAnalyticsParams,
} from "./useDashboardAnalytics"
import {
  dashboardAnalyticsV3Eligible,
  dashboardNeedsDailyRangeScope,
} from "@/lib/analytics/dashboardAnalyticsV3Eligibility"
import { loadAnalyticsDashboardBootstrapV3 } from "@/lib/backendV2/analyticsDashboardBootstrapV3Repository"
import { loadDashboardChartsV3 } from "@/lib/backendV2/analyticsDashboardChartsV3Repository"
import { loadAnalyticsDailyRangeBootstrap } from "@/lib/backendV2/analyticsDailyRangeBootstrapRepository"
import {
  mapDashboardV3BundleToOverlay,
  mergeDashboardAnalyticsWithV3Overlay,
  isMetricsOnlyDashboardBundle,
  resolveDashboardV3Bundle,
  type AnalyticsDashboardChartsPresetMap,
} from "@/lib/analytics/dashboardAnalyticsV3Mapper"
import {
  filterDailyRowsForDashboardScope,
  resolveDashboardScopePresetBundle,
} from "@/lib/analytics/dashboardAnalyticsV3ScopeBundle"
import { dashboardScopeCivilDateBounds } from "@/lib/analytics/dashboardScopeDateBounds"
import { resolveCalendarV2RpcAccountId } from "@/lib/analytics/calendarAnalyticsAggregator"
import { resolveCalendarV2RpcMode } from "@/lib/analytics/calendarAnalyticsAggregator"
import {
  revisionInt,
  type AnalyticsDashboardBootstrapV3,
} from "@/lib/backendV2/analyticsDashboardV3Contracts"
import { aggregatePresets } from "@/lib/backendV2/analyticsDashboardV3Contracts"
import { dashboardTimeFilterToV3Preset } from "@/lib/analytics/dashboardTimeFilterToV3Preset"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import {
  isAnalyticsHistoryComplete,
  subscribeAppDataCache,
} from "@/lib/appDataCache"
import {
  legacyDashboardScopeRequiresCompleteHistory,
  shouldBlockLegacyDashboardMetrics,
} from "@/lib/journal/legacyAnalyticsCompleteness"

export function useDashboardAnalyticsSource(
  params: UseDashboardAnalyticsParams
): DashboardAnalyticsResult & {
  analyticsV3Active: boolean
  analyticsV3Loading: boolean
  analyticsV3Error: string | null
  legacyAnalyticsHistoryPending: boolean
} {
  const v3Eligible = dashboardAnalyticsV3Eligible({
    userId: params.userId,
    accountFilter: params.accountFilter,
    accountTypeFilter: params.accountTypeFilter,
    timeFilter: params.timeFilter,
    selectedDate: params.selectedDate,
    customRangeStart: params.customRangeStart,
    customRangeEnd: params.customRangeEnd,
    showPublicOnly: params.showPublicOnly,
    isDemo: isDemoModeActive(),
  })

  const needsDailyScope = dashboardNeedsDailyRangeScope({
    userId: params.userId,
    accountFilter: params.accountFilter,
    accountTypeFilter: params.accountTypeFilter,
    timeFilter: params.timeFilter,
    selectedDate: params.selectedDate,
    customRangeStart: params.customRangeStart,
    customRangeEnd: params.customRangeEnd,
    showPublicOnly: params.showPublicOnly,
    isDemo: isDemoModeActive(),
  })

  const scopeRequiresCompleteHistory =
    legacyDashboardScopeRequiresCompleteHistory({
      timeFilter: params.timeFilter,
      customRangeStart: params.customRangeStart,
      customRangeEnd: params.customRangeEnd,
      selectedDate: params.selectedDate,
    })

  const analyticsHistoryComplete = useSyncExternalStore(
    subscribeAppDataCache,
    () => isAnalyticsHistoryComplete(params.userId ?? null),
    () => false
  )

  const legacyAnalyticsHistoryPending = shouldBlockLegacyDashboardMetrics({
    dashboardAnalyticsV3Eligible: v3Eligible,
    scopeRequiresCompleteHistory,
    analyticsHistoryComplete,
  })

  const legacyParams: UseDashboardAnalyticsParams =
    legacyAnalyticsHistoryPending
      ? { ...params, deferredTradesExcludingBacktest: [] }
      : params

  const legacy = useDashboardAnalytics(legacyParams)

  const [v3Loading, setV3Loading] = useState(false)
  const [v3Error, setV3Error] = useState<string | null>(null)
  const [bootstrap, setBootstrap] = useState<AnalyticsDashboardBootstrapV3 | null>(
    null
  )
  const [charts, setCharts] = useState<AnalyticsDashboardChartsPresetMap | null>(null)
  const [scopedDailyRows, setScopedDailyRows] = useState<
    import("@/lib/analytics/calendarAnalyticsAggregator").AnalyticsDailyStatRowV1[] | null
  >(null)

  const accountKey =
    params.accountFilter === "all" ? "all" : params.accountFilter
  const timeKey = params.timeFilter
  const scopeKey = `${accountKey}|${timeKey}|${params.accountTypeFilter}|${params.customRangeStart}|${params.customRangeEnd}|${params.selectedDate}`

  useEffect(() => {
    if (!v3Eligible || !params.userId) {
      setBootstrap(null)
      setCharts(null)
      setScopedDailyRows(null)
      setV3Error(null)
      setV3Loading(false)
      return
    }

    let cancelled = false
    const uid = params.userId
    setV3Loading(true)
    setV3Error(null)

    void (async () => {
      try {
        const loaded = await loadAnalyticsDashboardBootstrapV3(supabase, uid)
        if (cancelled) return
        const rev = revisionInt(loaded.bootstrap)
        const accountId =
          params.accountFilter !== "all" &&
          !params.accountFilter.startsWith("copy") &&
          params.accountFilter !== "copy_all"
            ? params.accountFilter
            : undefined
        const chartPresets = await loadDashboardChartsV3(supabase, uid, {
          revision: rev,
          accountId,
        })
        if (cancelled) return

        let dailyRows: typeof scopedDailyRows = null
        if (needsDailyScope) {
          const presetKey = dashboardTimeFilterToV3Preset(params.timeFilter)
          const presets = aggregatePresets(loaded.bootstrap)
          const bounds = dashboardScopeCivilDateBounds({
            timeFilter: params.timeFilter,
            customRangeStart: params.customRangeStart,
            customRangeEnd: params.customRangeEnd,
            selectedDate: params.selectedDate,
            presetBundle: presets[presetKey] ?? null,
          })
          if (bounds) {
            const rpcAccountId = resolveCalendarV2RpcAccountId(params.accountFilter)
            const rpcMode =
              params.accountTypeFilter !== "all"
                ? resolveCalendarV2RpcMode(params.accountTypeFilter)
                : undefined
            const range = await loadAnalyticsDailyRangeBootstrap(supabase, uid, {
              start: bounds.start,
              end: bounds.end,
              accountId: rpcAccountId,
              mode: rpcMode,
            })
            if (cancelled) return
            dailyRows = filterDailyRowsForDashboardScope(
              range.days as import("@/lib/analytics/calendarAnalyticsAggregator").AnalyticsDailyStatRowV1[],
              {
                accountFilter: params.accountFilter,
                accountTypeFilter: params.accountTypeFilter,
                accountShowInDropdowns: params.accountShowInDropdowns,
                copyGroups: params.copyGroups,
              }
            )
          }
        }

        setBootstrap(loaded.bootstrap)
        setCharts(chartPresets)
        setScopedDailyRows(dailyRows)
      } catch (err) {
        if (!cancelled) {
          setV3Error(err instanceof Error ? err.message : "Analytics V3 failed")
          setBootstrap(null)
          setCharts(null)
          setScopedDailyRows(null)
        }
      } finally {
        if (!cancelled) setV3Loading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [
    v3Eligible,
    needsDailyScope,
    params.userId,
    accountKey,
    timeKey,
    scopeKey,
    params.accountTypeFilter,
    params.copyGroups,
    params.accountShowInDropdowns,
    params.customRangeStart,
    params.customRangeEnd,
    params.selectedDate,
    params.accountFilter,
  ])

  return useMemo(() => {
    if (!v3Eligible || v3Error || !bootstrap) {
      return {
        ...legacy,
        analyticsV3Active: false,
        analyticsV3Loading: v3Eligible && v3Loading,
        analyticsV3Error: v3Eligible ? v3Error : null,
        legacyAnalyticsHistoryPending,
      }
    }

    const scopeBundle = needsDailyScope
      ? resolveDashboardScopePresetBundle({
          bootstrap,
          accountFilter: params.accountFilter,
          timeFilter: params.timeFilter,
          accountTypeFilter: params.accountTypeFilter,
          customRangeStart: params.customRangeStart,
          customRangeEnd: params.customRangeEnd,
          selectedDate: params.selectedDate,
          copyGroupAccountIds: params.copyGroupAccountIds,
          dailyRows: scopedDailyRows,
        })
      : null

    const bundle =
      scopeBundle ??
      resolveDashboardV3Bundle(
        bootstrap,
        params.accountFilter,
        params.timeFilter,
        charts
      )
    if (!bundle) {
      return {
        ...legacy,
        analyticsV3Active: false,
        analyticsV3Loading: v3Loading,
        analyticsV3Error: v3Error,
        legacyAnalyticsHistoryPending,
      }
    }

    const overlay = mapDashboardV3BundleToOverlay(bundle)
    const merged = mergeDashboardAnalyticsWithV3Overlay(legacy, overlay)
    if (needsDailyScope && isMetricsOnlyDashboardBundle(bundle)) {
      return {
        ...merged,
        maxDrawdown: legacy.maxDrawdown,
        equityDrawdownChartData: legacy.equityDrawdownChartData,
        streakData: legacy.streakData,
        hourData: legacy.hourData,
        weekdayHeatmap: legacy.weekdayHeatmap,
        weekdayData: legacy.weekdayData,
        sessionPieData: legacy.sessionPieData,
        symbolPerformanceRows: legacy.symbolPerformanceRows,
        analyticsV3Active: true,
        analyticsV3Loading: v3Loading,
        analyticsV3Error: null,
        legacyAnalyticsHistoryPending: false,
      }
    }
    return {
      ...merged,
      analyticsV3Active: true,
      analyticsV3Loading: v3Loading,
      analyticsV3Error: null,
      legacyAnalyticsHistoryPending: false,
    }
  }, [
    legacy,
    legacyAnalyticsHistoryPending,
    v3Eligible,
    v3Loading,
    v3Error,
    bootstrap,
    charts,
    scopedDailyRows,
    needsDailyScope,
    params.accountFilter,
    params.timeFilter,
    params.accountTypeFilter,
    params.customRangeStart,
    params.customRangeEnd,
    params.selectedDate,
    params.copyGroupAccountIds,
  ])
}