"use client"

import { useEffect, useMemo, useState } from "react"
import { useDashboardAnalyticsSource } from "@/app/(app)/dashboard/useDashboardAnalyticsSource"
import { dashboardSkipAnalyticsHistory } from "@/lib/analytics/dashboardAnalyticsV3Eligibility"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import { resolveTradesListV2Mode, tradesListV2Active } from "@/lib/trades/tradesListV2Eligibility"
import { useTradesListV2 } from "@/lib/trades/useTradesListV2"
import { DEFAULT_TRADES_PAGE_ADVANCED_FILTERS } from "@/lib/tradesPageFilters"
import type { DashboardAccountRow } from "@/app/components/dashboard/dashboardTypes"
import {
  buildDashboardScorecardFingerprint,
  readScorecardSession,
  scorecardScopeFiltersEqual,
  writeScorecardSession,
  type ScorecardScopeFilters,
} from "./scorecardSessionStore.ts"
import { formatPsychologyDashboardScopeLabel } from "@/lib/psychology/psychologyScopeLabel"
import { excludeBacktestTrades } from "@/lib/tradeModeFilters"
import {
  resolveCopyGroupAccountIdsForFilter,
  shouldFetchCopyTradingGroupsForFilter,
} from "@/lib/tradeAccountSelection"
import { useCachedAccounts, useCachedTrades, useTradesLoadError } from "@/lib/useAppDataCache"
import { useCopyTradingGroups } from "@/lib/useCopyTradingGroups"
import type { ScorecardAnalyticsContext, ScorecardResult } from "./types.ts"
import { useTradingScorecard } from "./useTradingScorecard.ts"
import {
  resolveScorecardTradesFetchLoading,
  shouldAwaitScorecardHydration,
} from "./scorecardPageHydrationState.ts"

export type ScorecardPageStatus = "loading" | "error" | "empty" | "ready"

export type ScorecardPageHydration = {
  status: ScorecardPageStatus
  result: ScorecardResult | null
  scopeLabel: string
  errorMessage: string | null
  totalTradesInScope: number
  /** Journal rows excluding backtests (before scope filter). */
  journalTradeCount: number
  usingCachedSnapshot: boolean
  filteredTrades: ReadonlyArray<Record<string, unknown>>
}

export function useScorecardPageHydration(
  userId: string | null | undefined,
  scopeFilters: ScorecardScopeFilters
): ScorecardPageHydration {
  const [snapshot] = useState(() => readScorecardSession())

  const skipAnalyticsHistory = dashboardSkipAnalyticsHistory({
    userId,
    accountFilter: scopeFilters.accountFilter,
    accountTypeFilter: scopeFilters.accountTypeFilter,
    timeFilter: scopeFilters.timeFilter,
    selectedDate: scopeFilters.selectedDate,
    customRangeStart: scopeFilters.customRangeStart,
    customRangeEnd: scopeFilters.customRangeEnd,
    showPublicOnly: scopeFilters.showPublicOnly,
  })
  const scorecardV2Active = tradesListV2Active(
    resolveTradesListV2Mode({
      userId,
      chartDrilldown: null,
      accountFilter: scopeFilters.accountFilter,
      selectedDate: scopeFilters.selectedDate,
      advancedFilters: DEFAULT_TRADES_PAGE_ADVANCED_FILTERS,
    })
  )
  const useV2ScopedTrades = Boolean(skipAnalyticsHistory && scorecardV2Active)
  const { trades: cacheTrades, loading: cacheTradesLoading } = useCachedTrades(userId, {
    analyticsHistory:
      !useV2ScopedTrades &&
      !(skipAnalyticsHistory && isBackendV2Enabled("dashboardAnalyticsV3")),
  })
  const { trades: scopedV2Trades, loading: scopedV2Loading } = useTradesListV2({
    userId,
    enabled: skipAnalyticsHistory && scorecardV2Active,
    /** Scorecard page only — complete scoped journal rows for rule metrics. */
    fetchAllPages: true,
    accountFilter: scopeFilters.accountFilter,
    accountTypeFilter: scopeFilters.accountTypeFilter,
    showPublicOnly: scopeFilters.showPublicOnly,
    timeframe: scopeFilters.timeFilter,
    customRangeStart: scopeFilters.customRangeStart,
    customRangeEnd: scopeFilters.customRangeEnd,
    selectedDate: scopeFilters.selectedDate,
    resultFilter: "all",
    sortBy: "newest",
    searchQuery: "",
    advancedFilters: DEFAULT_TRADES_PAGE_ADVANCED_FILTERS,
  })
  const trades = useV2ScopedTrades ? scopedV2Trades : cacheTrades
  const tradesFetchLoading = resolveScorecardTradesFetchLoading({
    useV2ScopedTrades,
    scopedV2Loading,
    cacheTradesLoading,
  })
  const tradesLoadError = useTradesLoadError(userId)
  const { accounts: accountRows, loading: accountsLoading } = useCachedAccounts(userId)

  const { copyGroups } = useCopyTradingGroups(
    userId,
    shouldFetchCopyTradingGroupsForFilter(false, scopeFilters.accountFilter)
  )

  const accountById = useMemo(() => {
    const m: Record<string, DashboardAccountRow> = {}
    accountRows.forEach((acc) => {
      m[String(acc.id)] = acc as DashboardAccountRow
    })
    return m
  }, [accountRows])

  const copyGroupAccountIds = useMemo(
    () => resolveCopyGroupAccountIdsForFilter(scopeFilters.accountFilter, copyGroups),
    [scopeFilters.accountFilter, copyGroups]
  )

  const tradesExcludingBacktest = useMemo(
    () => excludeBacktestTrades([...trades]),
    [trades]
  )

  const {
    filteredTrades,
    totalTrades,
    maxDrawdown,
    avgWin,
    avgLoss,
    periodTradingDayCount,
  } = useDashboardAnalyticsSource({
    userId,
    deferredTradesExcludingBacktest: tradesExcludingBacktest,
    showPublicOnly: scopeFilters.showPublicOnly,
    accountFilter: scopeFilters.accountFilter,
    accountTypeFilter: scopeFilters.accountTypeFilter,
    timeFilter: scopeFilters.timeFilter,
    selectedDate: scopeFilters.selectedDate,
    customRangeStart: scopeFilters.customRangeStart,
    customRangeEnd: scopeFilters.customRangeEnd,
    accountById,
    copyGroupAccountIds,
  })

  const scopeLabel = useMemo(
    () =>
      formatPsychologyDashboardScopeLabel({
        timeFilter: scopeFilters.timeFilter,
        selectedDate: scopeFilters.selectedDate,
        customRangeStart: scopeFilters.customRangeStart,
        customRangeEnd: scopeFilters.customRangeEnd,
        accountFilter: scopeFilters.accountFilter,
      }),
    [scopeFilters]
  )

  const scorecardAnalytics: ScorecardAnalyticsContext = useMemo(
    () => ({
      periodTradingDayCount,
      maxDrawdown,
      avgWin,
      avgLoss,
      totalTrades,
      postTripleLossWinRate: null,
    }),
    [periodTradingDayCount, maxDrawdown, avgWin, avgLoss, totalTrades]
  )

  const tradesReady =
    Boolean(userId) &&
    !tradesFetchLoading &&
    (!accountsLoading || accountRows.length > 0)

  const dashboardRows = useMemo(
    () => filteredTrades as ReadonlyArray<Record<string, unknown>>,
    [filteredTrades]
  )

  const snapshotMatchesScope = useMemo(() => {
    if (!snapshot?.filters || !userId) return false
    return scorecardScopeFiltersEqual(snapshot.filters, scopeFilters)
  }, [snapshot, scopeFilters, userId])

  const { ready: scorecardReady, loadError: journalLoadError, result: liveResult } =
    useTradingScorecard({
      userId,
      dashboardTrades: dashboardRows,
      tradesReady,
      scopeLabel,
      analytics: scorecardAnalytics,
    })

  useEffect(() => {
    if (!userId || !liveResult) return
    writeScorecardSession({
      filterFingerprint: buildDashboardScorecardFingerprint({
        userId,
        accountFilter: scopeFilters.accountFilter,
        accountTypeFilter: scopeFilters.accountTypeFilter,
        timeFilter: scopeFilters.timeFilter,
        selectedDate: scopeFilters.selectedDate,
        customRangeStart: scopeFilters.customRangeStart,
        customRangeEnd: scopeFilters.customRangeEnd,
        showPublicOnly: scopeFilters.showPublicOnly,
        tradeCount: totalTrades,
      }),
      scopeLabel: liveResult.scopeLabel,
      result: liveResult,
      filters: scopeFilters,
    })
  }, [userId, liveResult, scopeFilters, totalTrades])

  const staleSnapshotResult =
    snapshotMatchesScope && snapshot?.result ? snapshot.result : null
  const result = liveResult ?? staleSnapshotResult
  const displayScope = result?.scopeLabel ?? snapshot?.scopeLabel ?? scopeLabel

  const journalTradeCount = tradesExcludingBacktest.length

  if (!userId) {
    return {
      status: "loading",
      result: null,
      scopeLabel: displayScope,
      errorMessage: null,
      totalTradesInScope: 0,
      journalTradeCount: 0,
      usingCachedSnapshot: false,
      filteredTrades: [],
    }
  }

  const fetchError = tradesLoadError ?? journalLoadError
  if (fetchError && !result) {
    return {
      status: "error",
      result: null,
      scopeLabel: displayScope,
      errorMessage: fetchError,
      totalTradesInScope: totalTrades,
      journalTradeCount,
      usingCachedSnapshot: false,
      filteredTrades: dashboardRows,
    }
  }

  const awaitingData = shouldAwaitScorecardHydration({
    tradesFetchLoading,
    accountsLoading,
    accountCount: accountRows.length,
    scorecardReady,
    hasStaleSnapshot: Boolean(staleSnapshotResult),
  })

  if (awaitingData) {
    return {
      status: "loading",
      result: staleSnapshotResult,
      scopeLabel: displayScope,
      errorMessage: null,
      totalTradesInScope: totalTrades,
      journalTradeCount,
      usingCachedSnapshot: Boolean(staleSnapshotResult && !liveResult),
      filteredTrades: dashboardRows,
    }
  }

  if (scorecardReady && totalTrades === 0) {
    return {
      status: "empty",
      result: null,
      scopeLabel: displayScope,
      errorMessage: null,
      totalTradesInScope: 0,
      journalTradeCount,
      usingCachedSnapshot: false,
      filteredTrades: [],
    }
  }

  if (!result) {
    return {
      status: "empty",
      result: null,
      scopeLabel: displayScope,
      errorMessage: null,
      totalTradesInScope: totalTrades,
      journalTradeCount,
      usingCachedSnapshot: false,
      filteredTrades: dashboardRows,
    }
  }

  return {
    status: "ready",
    result,
    scopeLabel: displayScope,
    errorMessage: fetchError,
    totalTradesInScope: totalTrades,
    journalTradeCount,
    usingCachedSnapshot: Boolean(!liveResult && staleSnapshotResult),
    filteredTrades: dashboardRows,
  }
}
