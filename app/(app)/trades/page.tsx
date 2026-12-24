"use client"

import "./tradesNativeTheme.css"
import "./tradesV2Canvas.css"
import "./tradesMobileWeb.css"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { dedupeCopyTradedTradesForMetrics } from "@/lib/copyTradePresentation"
import { filterTradesForPerformanceSharePool } from "@/lib/performanceShare"
import { excludeBacktestTrades } from "@/lib/tradeModeFilters"
import { averageRrFromTrades } from "@/lib/tradeRr"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { supabase } from "../../../lib/supabaseClient"
import NativeIosPullToRefresh from "@/app/components/NativeIosPullToRefresh"
import { deleteUserTrade } from "@/lib/deleteTrade"
import {
  buildAccountFilterOptionsFromRows,
} from "@/lib/tradeAccountDisplay"
import { useRouter, useSearchParams } from "next/navigation"
import dynamic from "next/dynamic"
import TradesPageMainContent from "../../components/TradesPageMainContent"
import TradesPageOverlays from "../../components/TradesPageOverlays"
import ReelViewer from "../../components/profile/ReelViewer"
import { ConfirmModal, useDeleteTradeConfirmation } from "../../components/ui"
import { fetchReelsByTradeIds, type ReelRow } from "@/lib/reels"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { useCachedAccounts, useCachedTrades, useTradesLoadError } from "@/lib/useAppDataCache"
import { mobileWebTradesLoadErrorMessage } from "@/lib/mobileWebNetworkRecovery"
import { getCachedAccounts, getCachedTrades } from "@/lib/appDataCache"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import { useCopyTradingGroups } from "@/lib/useCopyTradingGroups"
import {
  isCopyGroupFilterValue,
  shouldFetchCopyTradingGroupsForFilter,
  isValidAccountFilterValue,
  resolveCopyGroupAccountIdsForFilter,
} from "@/lib/tradeAccountSelection"
import { tradeAnalysisHref } from "@/lib/tradeAnalysisNavigation"
import {
  parseTradesSelectedTradeId,
  tradesPageFiltersToRevealTrade,
} from "@/lib/tradesSelectedTrade"
import { useProGate } from "@/lib/useProGate"
import PlatformTradesHeader from "@/app/components/platform/PlatformTradesHeader"
import BrokerEnrichmentInboxBanner from "@/app/components/BrokerEnrichmentInboxBanner"
import type { TradesSortKey } from "@/lib/tradesSort"
import {
  tradeMatchesDashboardSelectedDate,
  tradeMatchesDashboardTimeFilter,
} from "@/lib/dashboardTradeDate"
import { writeTradeDetail } from "@/lib/tradeDetailCache"
import {
  consumeDashboardChartDrilldown,
  clearDashboardChartDrilldown,
  type DashboardChartDrilldownSeed,
} from "@/lib/dashboardChartDrilldownStore"
import {
  currentTradesChartDrilldownScope,
  dashboardChartDrilldownScopeMatches,
} from "@/lib/dashboardChartDrilldownScope"
import {
  DEFAULT_TRADES_PAGE_ADVANCED_FILTERS,
  type TradesPageAdvancedFilters,
  type TradesResultFilter,
} from "@/lib/tradesPageFilters"
import { buildTradesPageDisplayPipeline } from "@/lib/tradesPagePipeline"
import { groupTradesForTradesPageDisplay } from "@/lib/copyTradePresentation"
import {
  resolveTradesListV2Mode,
  tradesListV2Eligible,
} from "@/lib/trades/tradesListV2Eligibility"
import { useTradesListV2 } from "@/lib/trades/useTradesListV2"
import {
  resolveTradesPageShowLoadingSkeleton,
  tradesPageJournalHasTradesForEmptyUi,
} from "@/lib/trades/tradesPageLoadingState"

const QuickTradeModal = dynamic(
  () => import("../../components/QuickTradeModal"),
  { ssr: false }
)

export default function TradesPage() {
  const { user, profile: gateProfile, loading: profileLoading } = useUserProfile()
  const tradesLoadErrorRaw = useTradesLoadError(user?.id)
  const [tradesRetrying, setTradesRetrying] = useState(false)
  const {
    accounts: accountRows,
    loading: accountsLoading,
    refresh: refreshAccounts,
  } = useCachedAccounts(user?.id)

  const { presentFeature, verifiedTraxPro, proFeatureUnlocked } = useProGate(gateProfile)
  const isPro = verifiedTraxPro

  const [resultFilter, setResultFilter] = useState<TradesResultFilter>("all")
  const [advancedFilters, setAdvancedFilters] = useState<TradesPageAdvancedFilters>(
    DEFAULT_TRADES_PAGE_ADVANCED_FILTERS
  )
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [accountFilter, setAccountFilter] = useState("all")
  const [copyGroupsRequested, setCopyGroupsRequested] = useState(false)
  const requestCopyGroups = useCallback(() => {
    setCopyGroupsRequested(true)
  }, [])
  const { copyGroups } = useCopyTradingGroups(
    user?.id,
    shouldFetchCopyTradingGroupsForFilter(copyGroupsRequested, accountFilter)
  )
  const [accountTypeFilter, setAccountTypeFilter] = useState("all")
  const [showPublicOnly, setShowPublicOnly] = useState(false)
  const [timeframe, setTimeframe] = useState("90d")
  const [customRangeStart, setCustomRangeStart] = useState("")
  const [customRangeEnd, setCustomRangeEnd] = useState("")
  const [selectedDate, setSelectedDate] = useState("")
  const [editingTrade, setEditingTrade] = useState<any | null>(null)
  const [selectedTrade, setSelectedTrade] = useState<any | null>(null)
  const selectedTradeParamHandledRef = useRef<string | null>(null)
  const [showPerformanceShare, setShowPerformanceShare] = useState(false)
  const [showQuickTrade, setShowQuickTrade] = useState(false)
  const [sendTradeId, setSendTradeId] = useState<string | null>(null)
  const [visibleCount, setVisibleCount] = useState(10)
  const [sortBy, setSortBy] = useState<TradesSortKey>("newest")
  const [chartDrilldown, setChartDrilldown] =
    useState<DashboardChartDrilldownSeed | null>(null)

  const tradesV2Mode = resolveTradesListV2Mode({
    userId: user?.id,
    isDemo: isDemoModeActive(),
    chartDrilldown,
    accountFilter,
    selectedDate,
    advancedFilters,
  })
  const tradesV2Eligible = tradesListV2Eligible({
    userId: user?.id,
    isDemo: isDemoModeActive(),
    chartDrilldown,
    accountFilter,
    selectedDate,
    advancedFilters,
  })
  const tradesV2FetchAll = tradesV2Mode === "fetch_all"

  const {
    trades: v2Trades,
    error: v2Error,
    hasMore: v2HasMore,
    loadMore: v2LoadMore,
    refresh: v2Refresh,
    hasSettledLoad: v2HasSettledLoad,
    initialLoading: v2InitialLoading,
  } = useTradesListV2({
    userId: user?.id,
    enabled: tradesV2Eligible,
    fetchAllPages: tradesV2FetchAll,
    accountFilter,
    accountTypeFilter,
    showPublicOnly,
    timeframe,
    customRangeStart,
    customRangeEnd,
    selectedDate,
    resultFilter,
    sortBy,
    searchQuery,
    advancedFilters,
  })

  const {
    trades: legacyCachedTrades,
    loading: legacyTradesLoading,
    refresh: legacyRefreshTrades,
  } = useCachedTrades(user?.id, { fullHistory: !tradesV2Eligible })

  const cachedTrades = tradesV2Eligible ? v2Trades : legacyCachedTrades
  const refreshTrades = tradesV2Eligible ? v2Refresh : legacyRefreshTrades

  const legacyTradesInitialLoading =
    legacyTradesLoading &&
    !(user?.id != null && getCachedTrades(user.id) != null)
  const tradesInitialLoading = tradesV2Eligible
    ? v2InitialLoading
    : legacyTradesInitialLoading

  const tradesLoadError = useMemo(() => {
    if (tradesV2Eligible && v2Error) return v2Error
    return mobileWebTradesLoadErrorMessage(tradesLoadErrorRaw)
  }, [tradesV2Eligible, v2Error, tradesLoadErrorRaw])

  const trades = useMemo(
    () => excludeBacktestTrades([...cachedTrades]),
    [cachedTrades]
  )
  const tradesHasSettledLoad = tradesV2Eligible
    ? v2HasSettledLoad
    : user?.id != null && getCachedTrades(user.id) != null
  const accountsHasCachedData =
    user?.id != null && getCachedAccounts(user.id) != null

  const journalWindowTrades = user?.id != null ? getCachedTrades(user.id) : null
  const journalHasTradesForEmptyUi = tradesPageJournalHasTradesForEmptyUi({
    currentTradeCount: trades.length,
    journalWindowTradeCount: journalWindowTrades?.length ?? 0,
    journalWindowLoaded: journalWindowTrades != null,
  })

  const loading =
    (profileLoading && !gateProfile) ||
    resolveTradesPageShowLoadingSkeleton({
      tradesInitialLoading,
      tradesLoadError,
    }) ||
    (accountsLoading && accountRows.length === 0 && !accountsHasCachedData)

  const handleRetryTradesLoad = useCallback(async () => {
    setTradesRetrying(true)
    try {
      await Promise.all([refreshTrades(), refreshAccounts()])
    } finally {
      setTradesRetrying(false)
    }
  }, [refreshAccounts, refreshTrades])

  const [tradeReelsByTradeId, setTradeReelsByTradeId] = useState<
    Record<string, ReelRow>
  >({})
  const [selectedReplay, setSelectedReplay] = useState<ReelRow | null>(null)
  const router = useRouter()
  const searchParams = useSearchParams()

  const accountById = useMemo(() => {
    const m: Record<string, any> = {}
    accountRows.forEach((acc) => {
      m[String(acc.id)] = acc
    })
    return m
  }, [accountRows])

  useEffect(() => {
    if (!profileLoading && !user && !isDemoModeActive()) {
      router.push("/login")
    }
  }, [profileLoading, user, router])

  useEffect(() => {
    const seed = consumeDashboardChartDrilldown()
    if (!seed) return
    setChartDrilldown(seed)
    setAccountFilter(seed.scope.accountFilter)
    setAccountTypeFilter(seed.scope.accountTypeFilter)
    setTimeframe(seed.scope.timeframe)
    setSelectedDate(seed.scope.selectedDate)
    setCustomRangeStart(seed.scope.customRangeStart)
    setCustomRangeEnd(seed.scope.customRangeEnd)
    setShowPublicOnly(seed.scope.showPublicOnly)
  }, [])

  const tradesScopeKey = useMemo(
    () =>
      currentTradesChartDrilldownScope({
        accountFilter,
        accountTypeFilter,
        timeframe,
        selectedDate,
        customRangeStart,
        customRangeEnd,
        showPublicOnly,
      }),
    [
      accountFilter,
      accountTypeFilter,
      customRangeEnd,
      customRangeStart,
      selectedDate,
      showPublicOnly,
      timeframe,
    ]
  )

  useEffect(() => {
    if (!chartDrilldown) return
    if (dashboardChartDrilldownScopeMatches(chartDrilldown, tradesScopeKey)) {
      return
    }
    clearDashboardChartDrilldown()
    setChartDrilldown(null)
  }, [chartDrilldown, tradesScopeKey])

  useEffect(() => {
    setVisibleCount(10)
  }, [
    timeframe,
    accountFilter,
    accountTypeFilter,
    resultFilter,
    sortBy,
    searchQuery,
    advancedFilters,
    showPublicOnly,
    selectedDate,
    customRangeStart,
    customRangeEnd,
    chartDrilldown,
  ])

  const replaceSearchParam = useCallback(
    (key: string, value: string | null) => {
      if (typeof window === "undefined") return
      const url = new URL(window.location.href)
      if (value) {
        if (url.searchParams.get(key) === value) return
        url.searchParams.set(key, value)
      } else if (url.searchParams.has(key)) {
        url.searchParams.delete(key)
      } else {
        return
      }
      const next = url.search ? `${url.pathname}${url.search}` : url.pathname
      router.replace(next, { scroll: false })
    },
    [router]
  )

  useEffect(() => {
    if (loading || trades.length === 0) return

    const editId = searchParams.get("edit")?.trim()
    if (editId) {
      if (isExploreWriteBlocked()) {
        requestDemoSignup("edit")
        return
      }

      const trade = trades.find((t) => String(t.id) === editId)
      if (!trade) return

      // Keep the same object while the modal is open so trade-cache refreshes
      // do not wipe in-progress edits via InputTradeForm hydration.
      setEditingTrade((prev: any | null) =>
        prev && String(prev.id) === editId ? prev : { ...trade }
      )
      return
    }

    const tradeId = parseTradesSelectedTradeId(searchParams)
    if (!tradeId) {
      selectedTradeParamHandledRef.current = null
      return
    }
    if (selectedTradeParamHandledRef.current === tradeId) return

    const trade = trades.find((t) => String(t.id) === tradeId)
    if (!trade) return

    selectedTradeParamHandledRef.current = tradeId
    clearDashboardChartDrilldown()
    setChartDrilldown(null)
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 767px)").matches
    ) {
      writeTradeDetail(tradeId, {
        trade: { ...trade },
        ownerProfile: gateProfile
          ? {
              id: String(gateProfile.id),
              username: gateProfile.username ?? null,
              name: gateProfile.name ?? null,
              avatar_url: gateProfile.avatar_url ?? null,
            }
          : null,
        sessionUserId: user?.id,
      })
      router.replace(`/trade/${tradeId}`)
      return
    }
    setSelectedTrade((prev: any | null) =>
      prev && String(prev.id) === tradeId ? prev : { ...trade }
    )
    const next = tradesPageFiltersToRevealTrade(
      trade,
      {
        accountFilter,
        accountTypeFilter,
        timeframe,
        selectedDate,
        resultFilter,
        showPublicOnly,
        customRangeStart,
        customRangeEnd,
      },
      { accountById }
    )
    setAccountFilter(next.accountFilter)
    setAccountTypeFilter(next.accountTypeFilter)
    setTimeframe(next.timeframe)
    setSelectedDate(next.selectedDate)
    setResultFilter(next.resultFilter)
    setShowPublicOnly(next.showPublicOnly)
    setCustomRangeStart(next.customRangeStart)
    setCustomRangeEnd(next.customRangeEnd)
  }, [
    accountById,
    accountFilter,
    accountTypeFilter,
    gateProfile,
    customRangeEnd,
    customRangeStart,
    loading,
    resultFilter,
    router,
    searchParams,
    selectedDate,
    showPublicOnly,
    timeframe,
    trades,
    user?.id,
  ])

  const handleImportCsv = useCallback(() => {
    router.push("/import")
  }, [router])

  const handleEditTrade = useCallback((trade: any) => {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("edit")
      return
    }
    void import("@/lib/nativeHaptics").then(({ hapticLight }) => {
      hapticLight("open-trade")
    })
    setSelectedTrade(null)
    selectedTradeParamHandledRef.current = String(trade?.id ?? "") || null
    replaceSearchParam("trade", null)
    setEditingTrade({ ...trade })
  }, [replaceSearchParam])

  const performDeleteTrade = useCallback(
    async (id: string) => {
      if (isExploreWriteBlocked()) {
        requestDemoSignup("delete")
        return
      }
      await deleteUserTrade(supabase, id, { userId: user?.id })
      if (tradesV2Eligible) await v2Refresh()
    },
    [user?.id, tradesV2Eligible, v2Refresh]
  )

  const { requestDelete: handleDeleteTrade, confirmModalProps } =
    useDeleteTradeConfirmation(performDeleteTrade)

  const handleSendTrade = useCallback((trade: any) => {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("trade")
      return
    }
    setSendTradeId(String(trade.id))
  }, [])

  const handleOpenTradeReplay = useCallback(
    (trade: any) => {
      const reel = tradeReelsByTradeId[String(trade.id)]
      if (reel) setSelectedReplay(reel)
    },
    [tradeReelsByTradeId]
  )

  const handleAnalyzeTrade = useCallback(
    (trade: any) => {
      if (isExploreWriteBlocked()) {
        requestDemoSignup("ai")
        return
      }
      router.push(tradeAnalysisHref(trade.id))
    },
    [router]
  )

  const handleOpenTrade = useCallback((trade: any) => {
    const tradeId = String(trade?.id ?? "")
    if (
      tradeId &&
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 767px)").matches
    ) {
      writeTradeDetail(tradeId, {
        trade: { ...trade },
        ownerProfile: gateProfile
          ? {
              id: String(gateProfile.id),
              username: gateProfile.username ?? null,
              name: gateProfile.name ?? null,
              avatar_url: gateProfile.avatar_url ?? null,
            }
          : null,
        sessionUserId: user?.id,
      })
      router.push(`/trade/${tradeId}`)
      return
    }
    setEditingTrade(null)
    setSelectedTrade({ ...trade })
  }, [gateProfile, router, user?.id])

  const handleImageClick = useCallback((url: string) => {
    setSelectedImage(url)
  }, [])

  const handleCloseImageLightbox = useCallback(() => {
    setSelectedImage(null)
  }, [])

  const handleCloseEditForm = useCallback(() => {
    setEditingTrade(null)
    replaceSearchParam("edit", null)
  }, [replaceSearchParam])

  const handleCloseSelectedTrade = useCallback(() => {
    setSelectedTrade(null)
    selectedTradeParamHandledRef.current = null
    replaceSearchParam("trade", null)
  }, [replaceSearchParam])

  const handleTradeUpdated = useCallback((updated: Record<string, unknown>) => {
    const id = updated.id != null ? String(updated.id) : ""
    if (!id) return
    setSelectedTrade((prev: Record<string, unknown> | null) =>
      prev && String(prev.id) === id ? { ...prev, ...updated } : prev
    )
  }, [])

  const handleClosePerformanceShare = useCallback(() => {
    setShowPerformanceShare(false)
  }, [])

  const handleCloseSendModal = useCallback(() => {
    setSendTradeId(null)
  }, [])

  const handleOpenPerformanceShare = useCallback(() => {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("upload")
      return
    }
    if (presentFeature("performance_exports")) return
    setShowPerformanceShare(true)
  }, [presentFeature])

  const handleTogglePublicOnly = useCallback(() => {
    setShowPublicOnly((prev) => !prev)
  }, [])

  const handleLoadMore = useCallback(() => {
    setVisibleCount((prev) => prev + 10)
  }, [])

  const handleOpenQuickInput = useCallback(() => {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("trade")
      return
    }
    setShowQuickTrade(true)
  }, [])

  const handleTradeFormSaved = useCallback(() => {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("save")
      return
    }
    setEditingTrade(null)
    void refreshTrades()
  }, [refreshTrades])

  const handleTimeframeChange = useCallback((value: string) => {
    setTimeframe(value)
    if (value !== "custom") {
      setCustomRangeStart("")
      setCustomRangeEnd("")
    }
  }, [])

  const handleCustomRangeApply = useCallback((start: string, end: string) => {
    setSelectedDate("")
    setCustomRangeStart(start)
    setCustomRangeEnd(end)
    setTimeframe("custom")
  }, [])

  const accounts = useMemo(
    () => buildAccountFilterOptionsFromRows(accountRows),
    [accountRows]
  )

  const copyGroupAccountIds = useMemo(
    () => resolveCopyGroupAccountIdsForFilter(accountFilter, copyGroups),
    [accountFilter, copyGroups]
  )

  useEffect(() => {
    if (accountFilter === "all") return
    if (!isValidAccountFilterValue(accountFilter, accounts, copyGroups)) {
      setAccountFilter("all")
    }
  }, [accounts, accountFilter, copyGroups])

  const tradesForPerformanceSharePool = useMemo(
    () =>
      filterTradesForPerformanceSharePool(trades, {
        selectedDate,
        accountFilter,
        accountTypeFilter,
        resultFilter,
        showPublicOnly,
        accountById,
        copyGroupAccountIds,
      }),
    [
      trades,
      selectedDate,
      accountFilter,
      accountTypeFilter,
      resultFilter,
      showPublicOnly,
      accountById,
      copyGroupAccountIds,
    ]
  )

  const accountScopedTrades = useMemo(
    () =>
      filterTradesForPerformanceSharePool(trades, {
        selectedDate,
        accountFilter,
        accountTypeFilter,
        resultFilter: "all",
        showPublicOnly,
        accountById,
        copyGroupAccountIds,
      }),
    [
      trades,
      selectedDate,
      accountFilter,
      accountTypeFilter,
      showPublicOnly,
      accountById,
      copyGroupAccountIds,
    ]
  )

  const dateScopedTrades = useMemo(() => {
    if (tradesV2Eligible) return accountScopedTrades
    const now = new Date()
    return accountScopedTrades.filter((trade) => {
      if (selectedDate?.trim()) {
        return tradeMatchesDashboardSelectedDate(trade, selectedDate)
      }
      return tradeMatchesDashboardTimeFilter(
        trade,
        timeframe,
        now,
        customRangeStart,
        customRangeEnd
      )
    })
  }, [
    tradesV2Eligible,
    accountScopedTrades,
    timeframe,
    selectedDate,
    customRangeStart,
    customRangeEnd,
  ])

  const { eligibleTrades, tradeListItems } = useMemo(() => {
    if (tradesV2Eligible && !tradesV2FetchAll) {
      const items = groupTradesForTradesPageDisplay(dateScopedTrades)
      return { eligibleTrades: dateScopedTrades, tradeListItems: items }
    }
    if (tradesV2Eligible && tradesV2FetchAll) {
      return buildTradesPageDisplayPipeline({
        trades: dateScopedTrades,
        chartDrilldown,
        advancedFilters,
        resultFilter,
        searchQuery,
        sortBy,
        accountById,
      })
    }
    return buildTradesPageDisplayPipeline({
      trades: dateScopedTrades,
      chartDrilldown,
      advancedFilters,
      resultFilter,
      searchQuery,
      sortBy,
      accountById,
    })
  }, [
    tradesV2Eligible,
    tradesV2FetchAll,
    dateScopedTrades,
    chartDrilldown,
    advancedFilters,
    resultFilter,
    searchQuery,
    sortBy,
    accountById,
  ])

  const handleLoadMoreWithV2 = useCallback(() => {
    handleLoadMore()
    if (
      tradesV2Eligible &&
      visibleCount + 10 >= tradeListItems.length &&
      v2HasMore
    ) {
      void v2LoadMore()
    }
  }, [
    handleLoadMore,
    tradesV2Eligible,
    visibleCount,
    tradeListItems.length,
    v2HasMore,
    v2LoadMore,
  ])

  useEffect(() => {
    if (!selectedTrade?.id) return
    const idx = tradeListItems.findIndex((item) => {
      const row =
        item.kind === "copyGroup" ? item.representative : item.trade
      return String(row.id) === String(selectedTrade.id)
    })
    if (idx < 0) return
    setVisibleCount((prev) => (idx + 1 > prev ? idx + 1 : prev))
  }, [selectedTrade, tradeListItems])

  useEffect(() => {
    if (!selectedTrade?.id) return
    const el = document.getElementById(`trade-${selectedTrade.id}`)
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [selectedTrade, visibleCount])

  const displayedTradeItems = useMemo(
    () => tradeListItems.slice(0, visibleCount),
    [tradeListItems, visibleCount]
  )

  const groupedTradeItemsForPhotos = tradeListItems

  const reelFetchTradeIds = useMemo(
    () =>
      [
        ...new Set(
          displayedTradeItems
            .map((item) =>
              item.kind === "copyGroup"
                ? String(item.representative.id ?? "")
                : String(item.trade.id ?? "")
            )
            .filter((id) => id.trim() !== "")
        ),
      ],
    [displayedTradeItems]
  )

  useEffect(() => {
    if (!user?.id) {
      setTradeReelsByTradeId({})
      return
    }
    if (reelFetchTradeIds.length === 0) {
      setTradeReelsByTradeId({})
      return
    }

    let cancelled = false

    void fetchReelsByTradeIds(supabase, user.id, reelFetchTradeIds).then((map) => {
      if (cancelled) return
      const record: Record<string, ReelRow> = {}
      map.forEach((reel, tradeId) => {
        record[tradeId] = reel
      })
      setTradeReelsByTradeId(record)
    })

    return () => {
      cancelled = true
    }
  }, [reelFetchTradeIds, user?.id])

  const tradeStats = useMemo(() => {
    const metricRows = dedupeCopyTradedTradesForMetrics(eligibleTrades)
    const totalTrades = metricRows.length
    const wins = metricRows.filter((t) => Number(t.pnl) > 0)
    const winRate = totalTrades ? (wins.length / totalTrades) * 100 : 0
    const totalPnL = metricRows.reduce(
      (sum, t) => sum + (Number(t.pnl) || 0),
      0
    )
    const avgRR = averageRrFromTrades(metricRows)
    return { totalTrades, winRate, totalPnL, avgRR }
  }, [eligibleTrades])

  return (
    <>
      <NativeIosPullToRefresh
        onRefresh={async () => {
          await Promise.all([refreshTrades(), refreshAccounts()])
        }}
      >
      <div
        data-tt-native-surface="trades"
        data-tt-trades-v2=""
        data-tt-presentation-root=""
        data-tt-presentation-migrated=""
        className="trade-page-native-theme w-full px-2 pb-3 pt-0 max-lg:px-2 lg:pb-10"
      >
        <PlatformTradesHeader
          accounts={accounts}
          accountFilter={accountFilter}
          onAccountChange={setAccountFilter}
          isPro={isPro}
          copyGroups={copyGroups}
          accountTypeFilter={accountTypeFilter}
          onAccountTypeChange={setAccountTypeFilter}
          timeframe={timeframe}
          onTimeframeChange={handleTimeframeChange}
          customRangeStart={customRangeStart}
          customRangeEnd={customRangeEnd}
          onCustomRangeApply={handleCustomRangeApply}
          selectedDate={selectedDate}
          onSelectedDateChange={setSelectedDate}
          resultFilter={resultFilter}
          onResultFilterChange={setResultFilter}
          showPublicOnly={showPublicOnly}
          onTogglePublicOnly={handleTogglePublicOnly}
          onOpenPerformanceShare={handleOpenPerformanceShare}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          advancedFilters={advancedFilters}
          onAdvancedFiltersChange={setAdvancedFilters}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          onAccountPickerOpen={requestCopyGroups}
        />

        <div className="mx-auto w-full min-w-0 max-w-[1600px] px-1 md:px-6 xl:px-8 2xl:px-12">
          <BrokerEnrichmentInboxBanner />
          {chartDrilldown ? (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 py-2 text-sm">
              <span className="text-[color:var(--tt-text-secondary)]">
                Dashboard scope · chart bucket{" "}
                <span className="font-medium text-[color:var(--tt-text)]">
                  {chartDrilldown.bucketLabel}
                </span>
              </span>
              <button
                type="button"
                className="text-[color:var(--tt-text-link)] hover:underline"
                onClick={() => {
                  clearDashboardChartDrilldown()
                  setChartDrilldown(null)
                }}
              >
                Clear chart filter
              </button>
            </div>
          ) : null}
          <TradesPageMainContent
            loading={loading}
            accounts={accounts}
            accountFilter={accountFilter}
            onAccountChange={setAccountFilter}
            isPro={isPro}
            copyGroups={copyGroups}
            onAccountPickerOpen={requestCopyGroups}
            accountTypeFilter={accountTypeFilter}
            onAccountTypeChange={setAccountTypeFilter}
            timeframe={timeframe}
            onTimeframeChange={handleTimeframeChange}
            customRangeStart={customRangeStart}
            customRangeEnd={customRangeEnd}
            onCustomRangeApply={handleCustomRangeApply}
            selectedDate={selectedDate}
            onSelectedDateChange={setSelectedDate}
            resultFilter={resultFilter}
            onResultFilterChange={setResultFilter}
            onOpenQuickInput={handleOpenQuickInput}
            showPublicOnly={showPublicOnly}
            onTogglePublicOnly={handleTogglePublicOnly}
            onOpenPerformanceShare={handleOpenPerformanceShare}
            tradeStats={tradeStats}
            displayedTradeItems={displayedTradeItems}
            groupedTradeItemsForPhotos={groupedTradeItemsForPhotos}
            visibleTradesLength={tradeListItems.length}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            advancedFilters={advancedFilters}
            onAdvancedFiltersChange={setAdvancedFilters}
            hasAnyTrades={journalHasTradesForEmptyUi}
            visibleCount={visibleCount}
            accountById={accountById}
            gateProfile={gateProfile}
            onEditTrade={handleEditTrade}
            onDeleteTrade={handleDeleteTrade}
            onSendTrade={handleSendTrade}
            onAnalyzeTrade={handleAnalyzeTrade}
            onImageClick={handleImageClick}
            onLoadMore={handleLoadMoreWithV2}
            onImportCsv={handleImportCsv}
            tradesLoadError={tradesLoadError}
            onRetryTradesLoad={() => void handleRetryTradesLoad()}
            tradesRetrying={tradesRetrying}
            tradeReelsByTradeId={tradeReelsByTradeId}
            onOpenTradeReplay={handleOpenTradeReplay}
            editingTradeId={
              editingTrade?.id != null ? String(editingTrade.id) : null
            }
            selectedTradeId={
              selectedTrade?.id != null ? String(selectedTrade.id) : null
            }
            sortBy={sortBy}
            onSortByChange={setSortBy}
            onOpenTrade={handleOpenTrade}
          />
        </div>
      </div>
      </NativeIosPullToRefresh>

      <TradesPageOverlays
        selectedImage={selectedImage}
        selectedTrade={selectedTrade}
        editingTrade={editingTrade}
        showPerformanceShare={showPerformanceShare}
        sendTradeId={sendTradeId}
        tradesForPerformanceSharePool={tradesForPerformanceSharePool}
        gateProfile={gateProfile}
        customRangeStart={customRangeStart}
        customRangeEnd={customRangeEnd}
        accountById={accountById}
        attachedReel={
          selectedTrade?.id
            ? tradeReelsByTradeId[String(selectedTrade.id)] ?? null
            : null
        }
        onCloseImageLightbox={handleCloseImageLightbox}
        onCloseSelectedTrade={handleCloseSelectedTrade}
        onCloseEditForm={handleCloseEditForm}
        onTradeFormSaved={handleTradeFormSaved}
        onClosePerformanceShare={handleClosePerformanceShare}
        onCloseSendModal={handleCloseSendModal}
        onEditTrade={handleEditTrade}
        onDeleteTrade={handleDeleteTrade}
        onSendTrade={handleSendTrade}
        onAnalyzeTrade={handleAnalyzeTrade}
        onImageClick={handleImageClick}
        onOpenTradeReplay={handleOpenTradeReplay}
        onTradeUpdated={handleTradeUpdated}
      />

      <ConfirmModal {...confirmModalProps} />
      <QuickTradeModal
        open={showQuickTrade}
        userId={user?.id ?? null}
        onClose={() => setShowQuickTrade(false)}
      />

      <ReelViewer
        reel={selectedReplay}
        creator={
          gateProfile
            ? {
                username: gateProfile.username,
                avatar_url: gateProfile.avatar_url,
                name: gateProfile.name,
              }
            : null
        }
        onClose={() => setSelectedReplay(null)}
      />
    </>
  )
}
