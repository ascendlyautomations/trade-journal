"use client"

import DashboardFilters from "../../components/dashboard/DashboardFilters"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import NativeIosPullToRefresh from "@/app/components/NativeIosPullToRefresh"
import DashboardHeader from "../../components/dashboard/DashboardHeader"
import GettingStartedChecklist from "../../components/dashboard/GettingStartedChecklist"
import TradingPreferenceDiscovery from "../../components/analytics/TradingPreferenceDiscovery"
import DashboardJournalEmptyState from "../../components/dashboard/DashboardJournalEmptyState"
import TraxsProForLifeCard from "../../components/dashboard/TraxsProForLifeCard"
import DashboardAnalytics from "../../components/dashboard/DashboardAnalytics"
import DashboardCharts from "../../components/dashboard/DashboardCharts"
import DashboardV2HeroPerformance from "../../components/dashboard/v2/DashboardV2HeroPerformance"
import DashboardV2ChartsMosaic from "../../components/dashboard/v2/DashboardV2ChartsMosaic"
import DashboardV2TradingRulesSection from "../../components/dashboard/v2/DashboardV2TradingRulesSection"
import DashboardV2PsychologyGuardrails from "../../components/dashboard/v2/DashboardV2PsychologyGuardrails"
import { useDashboardPsychologyGuardrails } from "@/lib/psychology/useDashboardPsychologyGuardrails"
import DashboardPropFirmDetails from "../../components/dashboard/DashboardPropFirmDetails"
import DashboardDesktopLower from "../../components/dashboard/DashboardDesktopLower"
import { syncTimeframeDisplayLabel } from "../../components/dashboard/DashboardTimeframePicker"
import DashboardInsights from "../../components/dashboard/DashboardInsights"
import DashboardModals from "../../components/dashboard/DashboardModals"
import DashboardRecentTrades from "../../components/dashboard/DashboardRecentTrades"
import DashboardTradingReports from "../../components/dashboard/DashboardTradingReports"
import { DailyCheckInDashboardSlot } from "../../components/dashboard/DailyCheckInSection"
import DashboardBrokerIntegrationCard from "../../components/dashboard/DashboardBrokerIntegrationCard"
import DashboardPsychologyInsights, {
  DashboardPsychologyInsightsPlacement,
  DashboardPsychologyInsightsSlot,
} from "../../components/dashboard/DashboardPsychologyInsights"
import DashboardTradingScorecard, {
  buildDashboardScorecardFingerprint,
} from "../../components/scorecard/DashboardTradingScorecard"
import { writeScorecardLastScope } from "@/lib/scorecard/scorecardSessionStore"
import { writeDashboardChartDrilldown } from "@/lib/dashboardChartDrilldownStore"
import { useRouter } from "next/navigation"
import { formatPsychologyDashboardScopeLabel } from "@/lib/psychology/psychologyScopeLabel"
import type {
  DashboardAccountRow,
  DashboardTradeRow,
} from "../../components/dashboard/dashboardTypes"
import type { TradingReportsSectionHandle } from "@/app/components/trading-reports/TradingReportsSection"
import dynamic from "next/dynamic"
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import type {
  DashboardGearPersistedPrefs,
  GearDraftState,
} from "../../components/dashboard/dashboardGearTypes"
import {
  finalizeDrawdownLimitInput,
  sanitizeDashboardAccountFilter,
  sanitizeHydratedDashboardFilters,
  sanitizeDrawdownLimitInput,
  shouldShowPropFirmDashboardLink,
} from "../../components/dashboard/dashboardGearUtils"
import { resolveDashboardPropFirmAccount } from "@/lib/dashboardPropFirmContext"
import {
  buildAccountFilterOptionsFromRows,
} from "@/lib/tradeAccountDisplay"
import EmptyState from "../../components/ui/EmptyState"
import { SkeletonDashboardPage } from "../../components/ui/skeletons"
import {
  mirrorAccountSettingsMaxDrawdownLimit,
} from "@/lib/profileSplitMirrorWrites"
import { supabase } from "../../../lib/supabaseClient"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
import { useProGate } from "@/lib/useProGate"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import { CREATOR_ACCESS_SUCCESS_MESSAGE } from "@/lib/creatorAccess"
import { filterTradesForPerformanceSharePool } from "@/lib/performanceShare"
import { excludeBacktestTrades } from "@/lib/tradeModeFilters"
import { useCopyTradingGroups } from "@/lib/useCopyTradingGroups"
import {
  isValidAccountFilterValue,
  isCopyGroupFilterValue,
  shouldFetchCopyTradingGroupsForFilter,
  resolveCopyGroupAccountIdsForFilter,
} from "@/lib/tradeAccountSelection"
import { knownPnl } from "@/lib/analytics/knownPnl"
import {
  getDashboardTradingDayKey,
} from "@/lib/dashboardTradeDate"
import {
  DASHBOARD_DEFAULT_TIME_FILTER,
  DASHBOARD_DEMO_DEFAULT_TIME_FILTER,
  resolveInitialDashboardTimeframe,
} from "@/lib/dashboardInitialTimeframe"
import { isDemoUserId } from "@/lib/demo/constants"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import {
  dispatchGettingStartedSignalsRefresh,
  notifyGettingStartedChecklistMaybeCompleted,
} from "@/lib/gettingStartedProgressSync"
import {
  markStripeReconciliationPending,
  subscribeStripeReconciliationComplete,
} from "@/lib/stripeReconciliation"
import {
  shouldAutoShowGettingStartedChecklist,
} from "@/lib/gettingStartedChecklist"
import {
  auditLogDashboardDecision,
  auditLogDashboardMounted,
} from "@/lib/onboardingChecklistAudit"
import { useGettingStartedProgress } from "@/lib/GettingStartedProgressProvider"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { dashboardPayoutTotalFromHistory } from "@/lib/dashboardPayoutScope"
import { accountRowVisibleInAnalyticsFilters } from "@/lib/tradeAccountVisibility"
import { useWithdrawalsHistory } from "@/lib/useWithdrawalsHistory"
import { shouldShowProForLifeCard } from "@/lib/earlyAccess"
import { usePrefetchSecondaryRoutesWhenReady } from "@/lib/usePrefetchSecondaryRoutesWhenReady"
import {
  useCachedAccounts,
  useCachedTrades,
  useTradesLoadError,
} from "@/lib/useAppDataCache"
import {
  ensureAccountsLoaded,
  ensureTradesLoaded,
  getCachedTrades,
} from "@/lib/appDataCache"
import { FeedbackModal, useFeedbackPopup } from "@/app/components/ui"
import { useDashboardModals } from "./useDashboardModals"
import { useDashboardAnalyticsSource } from "./useDashboardAnalyticsSource"
import {
  dashboardAnalyticsV3Eligible,
  dashboardSkipAnalyticsHistory,
} from "@/lib/analytics/dashboardAnalyticsV3Eligibility"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import DashboardLiveAccountValueMetric from "../../components/dashboard/DashboardLiveAccountValueMetric"
import { useDashboardLiveAccountBundle } from "../../components/dashboard/useDashboardLiveAccountBundle"
import { resolveDashboardLiveSingleAccountId } from "@/lib/dashboardLiveAccountValue"
import { supportsLiveWithdrawal } from "@/lib/accountPayoutPolicy"
import MobileWebDashboardEquityDrawdownSettingsSheet from "@/app/components/mobile/dashboard/MobileWebDashboardEquityDrawdownSettingsSheet"
import {
  readLivePersonalDrawdownGearFromAccount,
  type LivePersonalDrawdownConfig,
} from "@/lib/livePersonalDrawdown"
import { saveLivePersonalDrawdownConfig } from "@/lib/livePersonalDrawdownSave"
import { upsertAccountInCache } from "@/lib/appDataCache"
import {
  invalidateDashboardBootstrap,
  readDashboardBootstrapCache,
} from "@/lib/backendV2/dashboardBootstrapCache"
import { fetchProfilePayoutTotal } from "@/lib/profileOverviewExtras.ts"
import "./dashboardCanvas.css"
import "./dashboardV2Canvas.css"
import "../trades/tradesV2Canvas.css"

function DashboardPremiumPreviewSkeleton() {
  return (
    <div className="border-t border-white/10 pt-6 md:pt-8" aria-hidden>
      <div className="mb-4 h-6 w-64 animate-pulse rounded-md bg-white/10 md:mb-6" />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:gap-3 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="min-h-[220px] animate-pulse rounded-xl border border-white/10 bg-white/5 md:min-h-[260px]"
          />
        ))}
      </div>
    </div>
  )
}

const DashboardPremiumPreviewSection = dynamic(
  () => import("../../components/dashboard/DashboardPremiumPreviewSection"),
  { loading: () => <DashboardPremiumPreviewSkeleton /> }
)
function DashboardDeferredSectionsSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <div className="h-72 animate-pulse rounded-xl border border-white/10 bg-white/5" />
      <div className="grid gap-3 md:grid-cols-2">
        <div className="h-48 animate-pulse rounded-xl border border-white/10 bg-white/5" />
        <div className="h-48 animate-pulse rounded-xl border border-white/10 bg-white/5" />
      </div>
    </div>
  )
}

const DASHBOARD_GEAR_PREFS_KEY = "tradetrax_dashboard_prefs_v1"

function loadDashboardGearPrefs(): Partial<DashboardGearPersistedPrefs> | null {
  if (typeof window === "undefined") return null
  try {
    const s = window.localStorage.getItem(DASHBOARD_GEAR_PREFS_KEY)
    if (!s) return null
    const p = JSON.parse(s) as Partial<DashboardGearPersistedPrefs>
    return p && typeof p === "object" ? p : null
  } catch {
    return null
  }
}

function saveDashboardGearPrefs(p: DashboardGearPersistedPrefs) {
  try {
    window.localStorage.setItem(DASHBOARD_GEAR_PREFS_KEY, JSON.stringify(p))
  } catch {
    /* ignore quota / private mode */
  }
}

function mergeDashboardGearPrefs(
  patch: Partial<DashboardGearPersistedPrefs>
): DashboardGearPersistedPrefs {
  const existing = loadDashboardGearPrefs()
  return {
    timeFilter:
      patch.timeFilter ??
      existing?.timeFilter ??
      DASHBOARD_DEFAULT_TIME_FILTER,
    hasUserSelectedTimeframe:
      patch.hasUserSelectedTimeframe ?? existing?.hasUserSelectedTimeframe,
    accountFilter: patch.accountFilter ?? existing?.accountFilter ?? "all",
    accountTypeFilter:
      patch.accountTypeFilter ?? existing?.accountTypeFilter ?? "all",
    showPublicOnly:
      patch.showPublicOnly ?? existing?.showPublicOnly ?? false,
    showEquity: patch.showEquity ?? existing?.showEquity ?? true,
    showDrawdown: patch.showDrawdown ?? existing?.showDrawdown ?? true,
    showInsights: patch.showInsights ?? existing?.showInsights ?? true,
    showSessions: patch.showSessions ?? existing?.showSessions ?? true,
    showBestSetup: patch.showBestSetup ?? existing?.showBestSetup ?? true,
    showWorstSetup: patch.showWorstSetup ?? existing?.showWorstSetup ?? true,
    showWarnings: patch.showWarnings ?? existing?.showWarnings ?? true,
  }
}

function inferredUserSelectedDashboardTimeframe(
  prefs: Partial<DashboardGearPersistedPrefs> | null
): boolean {
  if (!prefs) return false
  if (prefs.hasUserSelectedTimeframe === true) return true
  if (prefs.hasUserSelectedTimeframe === false) return false
  return prefs.timeFilter != null
}

function isDashboardDemoExperience(userId: string | null | undefined): boolean {
  return isDemoModeActive() || isDemoUserId(userId)
}

export default function Dashboard() {
  const { showPopup, feedbackModalProps } = useFeedbackPopup()
  const {
    progress: gettingStartedProgress,
    signals: checklistSignals,
    signalsReady: checklistSignalsReady,
    refreshChecklistSignals,
  } = useGettingStartedProgress()
  const {
    user,
    profile,
    loading: profileLoading,
    setProfile,
    refreshProfile,
  } = useUserProfile()
  const tradesLoadError = useTradesLoadError(user?.id)
  const { accounts: accountRows, loading: accountsLoading } =
    useCachedAccounts(user?.id)
  const {
    access,
    proFeatureUnlocked,
    entitlementStatus,
    refreshEntitlement,
    presentFeature,
  } = useProGate(profile)
  const isPro = proFeatureUnlocked
  const router = useRouter()
  const {
    items: withdrawalHistoryItems,
    loading: withdrawalHistoryLoading,
  } = useWithdrawalsHistory(user?.id)
  const [deferredSectionsReady, setDeferredSectionsReady] = useState(false)
  const [dashboardPayoutsTotal, setDashboardPayoutsTotal] = useState<
    number | null | undefined
  >(undefined)
  const [accountFilter, setAccountFilter] = useState("all")
  const [copyGroupsRequested, setCopyGroupsRequested] = useState(false)
  const requestCopyGroups = useCallback(() => {
    setCopyGroupsRequested(true)
  }, [])

  useEffect(() => {
    if (!user?.id || isDemoModeActive()) {
      setDashboardPayoutsTotal(undefined)
      return
    }
    const uid = user.id
    const cached = readDashboardBootstrapCache(uid)
    if (cached?.data?.payout_total !== undefined) {
      const n = Number(cached.data.payout_total)
      setDashboardPayoutsTotal(Number.isFinite(n) ? n : null)
      return
    }
    let cancelled = false
    void fetchProfilePayoutTotal(supabase, uid).then((total) => {
      if (!cancelled) setDashboardPayoutsTotal(total)
    })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  useEffect(() => {
    const prefs = loadDashboardGearPrefs()
    if (isCopyGroupFilterValue(prefs?.accountFilter)) {
      setCopyGroupsRequested(true)
    }
  }, [])
  // Copy groups load on demand — picker open or active copy-group filter (Free + Pro).
  const { copyGroups } = useCopyTradingGroups(
    user?.id,
    shouldFetchCopyTradingGroupsForFilter(copyGroupsRequested, accountFilter)
  )
  const [accountTypeFilter, setAccountTypeFilter] = useState("all")
  const [timeFilter, setTimeFilter] = useState(() =>
    typeof window !== "undefined" && isDemoModeActive()
      ? DASHBOARD_DEMO_DEFAULT_TIME_FILTER
      : DASHBOARD_DEFAULT_TIME_FILTER
  )
  const [hasUserSelectedTimeframe, setHasUserSelectedTimeframe] = useState(false)
  const [customRangeStart, setCustomRangeStart] = useState("")
  const [customRangeEnd, setCustomRangeEnd] = useState("")
  const [selectedDate, setSelectedDate] = useState("")
  const [showPublicOnly, setShowPublicOnly] = useState(false)
  const v3EligibilityInput = {
    userId: user?.id,
    accountFilter,
    accountTypeFilter,
    timeFilter,
    selectedDate,
    customRangeStart,
    customRangeEnd,
    showPublicOnly,
    isDemo: isDashboardDemoExperience(user?.id),
  }
  const skipAnalyticsHistory = dashboardSkipAnalyticsHistory(v3EligibilityInput)
  const { trades, loading: tradesLoading } = useCachedTrades(user?.id, {
    analyticsHistory: !(skipAnalyticsHistory && isBackendV2Enabled("dashboardAnalyticsV3")),
  })
  const [showControls, setShowControls] = useState(false)
  const [equityDrawdownSheetOpen, setEquityDrawdownSheetOpen] = useState(false)
  const [showEquity, setShowEquity] = useState(true)
  const [showDrawdown, setShowDrawdown] = useState(true)
  const [showInsights, setShowInsights] = useState(true)
  const [showSessions, setShowSessions] = useState(true)
  const [showBestSetup, setShowBestSetup] = useState(true)
  const [showWorstSetup, setShowWorstSetup] = useState(true)
  const [showWarnings, setShowWarnings] = useState(true)
  /** Snapshot of gear-panel fields while open; committed on Save. */
  const [gearDraft, setGearDraft] = useState<GearDraftState | null>(null)
  const [ddInputFocused, setDdInputFocused] = useState(false)
  const [savingGearSettings, setSavingGearSettings] = useState(false)
  const {
    performanceShareOpen: showPerformanceShare,
    openPerformanceShare,
    closePerformanceShare,
    quickTradeOpen: showQuickTrade,
    openQuickTrade,
    closeQuickTrade,
    importOpen: showImportModal,
    openImport,
    closeImport,
    editingTrade,
    setEditingTrade,
    selectedImage,
    closeImage,
    sendTradeId,
    closeSend,
    closeTrade,
  } = useDashboardModals()
  const tradingReportsRef = useRef<TradingReportsSectionHandle>(null)
  const didHydrateDashboardPrefs = useRef(false)
  /** Same fetch as /trades — used only for filter dropdown labels (#account_number vs UUID). */

  const pageDataLoading =
    (profileLoading && !profile) ||
    (tradesLoading && trades.length === 0) ||
    (accountsLoading && accountRows.length === 0)

  const accountById = useMemo(() => {
    const m: Record<string, DashboardAccountRow> = {}
    accountRows.forEach((acc) => {
      m[String(acc.id)] = acc
    })
    return m
  }, [accountRows])

  const accountShowInDropdowns = useMemo(() => {
    const m: Record<string, boolean> = {}
    accountRows.forEach((acc) => {
      m[String(acc.id)] = acc.show_in_account_dropdowns !== false
    })
    return m
  }, [accountRows])

  const accounts = useMemo(
    () => buildAccountFilterOptionsFromRows(accountRows),
    [accountRows]
  )

  const copyGroupAccountIds = useMemo(
    () => resolveCopyGroupAccountIdsForFilter(accountFilter, copyGroups),
    [accountFilter, copyGroups]
  )

  const dashboardPayoutScope = useMemo(
    () => ({
      accountFilter,
      accountTypeFilter,
      timeFilter,
      selectedDate,
      customRangeStart,
      customRangeEnd,
      accountById,
      copyGroupAccountIds: copyGroupAccountIds ?? undefined,
    }),
    [
      accountFilter,
      accountTypeFilter,
      timeFilter,
      selectedDate,
      customRangeStart,
      customRangeEnd,
      accountById,
      copyGroupAccountIds,
    ]
  )

  const scopedDashboardPayoutTotal = useMemo(() => {
    if (withdrawalHistoryLoading) return null
    return dashboardPayoutTotalFromHistory(
      withdrawalHistoryItems,
      dashboardPayoutScope
    )
  }, [withdrawalHistoryItems, withdrawalHistoryLoading, dashboardPayoutScope])

  const dashboardHomePayoutScope =
    accountFilter === "all" &&
    timeFilter === "all" &&
    !selectedDate.trim() &&
    !customRangeStart.trim() &&
    !customRangeEnd.trim() &&
    accountTypeFilter === "all" &&
    !showPublicOnly

  const totalWithdrawalsAmount = scopedDashboardPayoutTotal

  const visibleAccountForPayoutHydration = useMemo(
    () =>
      (accountRows ?? []).some((row) =>
        accountRowVisibleInAnalyticsFilters(row)
      ),
    [accountRows]
  )

  const dashboardPayoutsDisplayTotal = useMemo((): number | null => {
    if (scopedDashboardPayoutTotal != null) return scopedDashboardPayoutTotal
    if (
      dashboardHomePayoutScope &&
      visibleAccountForPayoutHydration &&
      withdrawalHistoryLoading &&
      dashboardPayoutsTotal !== undefined
    ) {
      return dashboardPayoutsTotal ?? null
    }
    return scopedDashboardPayoutTotal
  }, [
    scopedDashboardPayoutTotal,
    dashboardHomePayoutScope,
    visibleAccountForPayoutHydration,
    withdrawalHistoryLoading,
    dashboardPayoutsTotal,
  ])

  const showPropFirmLink = useMemo(
    () =>
      shouldShowPropFirmDashboardLink({
        accountFilter,
        accountTypeFilter,
        accountById,
      }),
    [accountFilter, accountTypeFilter, accountById]
  )

  const propFirmAccount = useMemo(
    () => resolveDashboardPropFirmAccount(accountFilter, accountById),
    [accountFilter, accountById]
  )

  const liveGearPersistedDrawdownKey = useMemo(() => {
    const liveId = resolveDashboardLiveSingleAccountId({
      userId: user?.id,
      accountFilter,
      accountById,
      propFirmAccountId: propFirmAccount?.id,
    })
    if (!liveId) return "none"
    const row = accountById[liveId]
    if (!row) return `${liveId}:pending`
    return `${liveId}:${String(row.max_drawdown ?? "")}:${String(row.drawdown_type ?? "")}`
  }, [user?.id, accountFilter, accountById, propFirmAccount?.id])

  const propFirmTrades = useMemo(() => {
    if (!propFirmAccount) return []
    return trades.filter(
      (trade) => String(trade.account_id ?? "") === propFirmAccount.id
    )
  }, [trades, propFirmAccount])

  const tradesExcludingBacktest = useMemo(
    () => excludeBacktestTrades([...trades]),
    [trades]
  )
  const deferredTradesExcludingBacktest = useDeferredValue(tradesExcludingBacktest)

  function handleDashboardTimeframeChange(value: string) {
    setHasUserSelectedTimeframe(true)
    setTimeFilter(value)
    if (value !== "custom") {
      setCustomRangeStart("")
      setCustomRangeEnd("")
    }
    saveDashboardGearPrefs(
      mergeDashboardGearPrefs({
        timeFilter: value,
        hasUserSelectedTimeframe: true,
      })
    )
  }

  function handleDashboardSelectedDateChange(value: string) {
    if (value.trim()) {
      setHasUserSelectedTimeframe(true)
      saveDashboardGearPrefs(
        mergeDashboardGearPrefs({
          hasUserSelectedTimeframe: true,
        })
      )
    }
    setSelectedDate(value)
  }

  function handleDashboardCustomRangeApply(start: string, end: string) {
    setHasUserSelectedTimeframe(true)
    setSelectedDate("")
    setCustomRangeStart(start)
    setCustomRangeEnd(end)
    setTimeFilter("custom")
    saveDashboardGearPrefs(
      mergeDashboardGearPrefs({
        timeFilter: "custom",
        hasUserSelectedTimeframe: true,
      })
    )
  }

  const tradesForPerformanceSharePool = useMemo(
    () => {
      if (!showPerformanceShare) return []
      return filterTradesForPerformanceSharePool(tradesExcludingBacktest, {
        selectedDate,
        accountFilter,
        accountTypeFilter,
        showPublicOnly,
        accountById,
        copyGroupAccountIds,
      })
    },
    [
      showPerformanceShare,
      tradesExcludingBacktest,
      selectedDate,
      accountFilter,
      accountTypeFilter,
      showPublicOnly,
      accountById,
      copyGroupAccountIds,
    ]
  )

  // Pull-to-refresh, import completion, and Stripe reconciliation.
  // Refreshes the recent rich window plus narrow analytics history.
  // Does not download the full journal. If that journal cache already exists,
  // numeric fields update in place and journal text on those rows is kept.
  const refreshDashboardData = useCallback(async () => {
    const currentUserId = user?.id
    if (!currentUserId) return

    const refreshTrades =
      skipAnalyticsHistory && isBackendV2Enabled("dashboardAnalyticsV3")
        ? ensureTradesLoaded(supabase, currentUserId, { force: true })
        : ensureTradesLoaded(supabase, currentUserId, {
            force: true,
            analyticsHistory: true,
          })
    await Promise.all([
      refreshTrades,
      ensureAccountsLoaded(supabase, currentUserId, { force: true }),
    ])
  }, [user?.id, skipAnalyticsHistory])

  const handleImportModalComplete = useCallback(async () => {
    closeImport()
    void import("@/lib/nativeHaptics").then(({ hapticSuccess }) => {
      hapticSuccess("trade-imported")
    })
    notifyGettingStartedChecklistMaybeCompleted()
    dispatchGettingStartedSignalsRefresh()
    await refreshDashboardData()
  }, [closeImport, refreshDashboardData])

  useEffect(() => {
    auditLogDashboardMounted(user?.id ?? null)
  }, [user?.id])

  const hasSeenOnboardingCompletePopup =
    profile?.has_seen_onboarding_complete_popup === true ||
    checklistSignals.hasSeenOnboardingCompletePopup

  useEffect(() => {
    if (!user?.id) return

    const profileLoaded = profile != null
    const onboardingCompleted = profileLoaded
      ? profile.onboarding_completed === true
      : checklistSignals.onboardingCompleted
    // Mirrors the render gate: nothing mounts until the checklist signals are
    // resolved (fetched or restored from the session cache); trades cache can
    // only hide the card sooner via the max().
    const effectiveTradeCount = Math.max(
      checklistSignals.tradeCount,
      trades.length
    )

    const renderChecklist =
      checklistSignalsReady &&
      shouldAutoShowGettingStartedChecklist(user.id, {
        onboardingCompleted,
        allComplete: gettingStartedProgress.allComplete,
        hasSeenOnboardingCompletePopup,
        tradeCount: effectiveTradeCount,
      })

    auditLogDashboardDecision({
      source: "app/(app)/dashboard/page.tsx",
      onboardingResolved: checklistSignalsReady,
      onboardingCompleted,
      renderChecklist,
      reason: !checklistSignalsReady
        ? "waiting for checklist signals (fetch or session cache)"
        : !onboardingCompleted
          ? "profile onboarding incomplete"
          : effectiveTradeCount > 0
            ? "first trade logged — checklist moves to navbar"
            : gettingStartedProgress.allComplete ||
                hasSeenOnboardingCompletePopup
              ? "getting started complete or popup seen"
              : renderChecklist
                ? "active getting started — auto-show until first trade"
                : "session dismissed or no user",
    })
  }, [
    user?.id,
    profile,
    profileLoading,
    checklistSignalsReady,
    checklistSignals.onboardingCompleted,
    checklistSignals.hasSeenOnboardingCompletePopup,
    checklistSignals.tradeCount,
    gettingStartedProgress.allComplete,
    hasSeenOnboardingCompletePopup,
    trades.length,
  ])

  useEffect(() => {
    if (typeof window === "undefined") return
    const params = new URLSearchParams(window.location.search)
    if (params.get("checkout") !== "success") return

    if (user?.id) {
      markStripeReconciliationPending(user.id)
    }

    const url = new URL(window.location.href)
    url.searchParams.delete("checkout")
    window.history.replaceState({}, "", `${url.pathname}${url.search}`)
  }, [user?.id])

  useEffect(() => {
    if (typeof window === "undefined") return
    const params = new URLSearchParams(window.location.search)
    if (params.get("creator") !== "activated") return

    showPopup({
      type: "success",
      message: CREATOR_ACCESS_SUCCESS_MESSAGE,
      persist: true,
    })

    const url = new URL(window.location.href)
    url.searchParams.delete("creator")
    window.history.replaceState({}, "", `${url.pathname}${url.search}`)
  }, [showPopup])

  useEffect(() => {
    return subscribeStripeReconciliationComplete(() => {
      void (async () => {
        await refreshChecklistSignals({ fromUserAction: true })
        dispatchGettingStartedSignalsRefresh()
        void refreshDashboardData()
      })()
    })
  }, [refreshChecklistSignals, refreshDashboardData])

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const node = e.target
      const el = node instanceof Element ? node : (node as Node).parentElement
      if (!el?.closest(".dashboard-controls")) {
        setShowControls(false)
      }
    }
    document.addEventListener("click", handleClick)
    return () => document.removeEventListener("click", handleClick)
  }, [])

  useEffect(() => {
    if (!showControls) {
      setGearDraft(null)
      setDdInputFocused(false)
      return
    }
    const liveGearAccountId = resolveDashboardLiveSingleAccountId({
      userId: user?.id,
      accountFilter,
      accountById,
      propFirmAccountId: propFirmAccount?.id,
    })
    const liveGearAccount = liveGearAccountId
      ? accountById[liveGearAccountId]
      : null
    const liveGear = readLivePersonalDrawdownGearFromAccount(liveGearAccount)
    setGearDraft({
      timeFilter,
      accountFilter,
      accountTypeFilter,
      showPublicOnly,
      showEquity,
      showDrawdown,
      showInsights,
      showSessions,
      showBestSetup,
      showWorstSetup,
      showWarnings,
      livePersonalDrawdown: liveGearAccountId != null,
      liveDrawdownType: liveGear.limitType,
      drawdownLimit: liveGear.limitAmountRaw
        ? sanitizeDrawdownLimitInput(liveGear.limitAmountRaw)
        : "",
    })
    // Snapshot when the panel opens only (avoid resetting drafts while editing).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showControls])

  useEffect(() => {
    if (!showControls) return
    const liveGearAccountId = resolveDashboardLiveSingleAccountId({
      userId: user?.id,
      accountFilter,
      accountById,
      propFirmAccountId: propFirmAccount?.id,
    })
    const liveGearAccount = liveGearAccountId
      ? accountById[liveGearAccountId]
      : null
    const liveGear = readLivePersonalDrawdownGearFromAccount(liveGearAccount)
    setGearDraft((draft) =>
      draft
        ? {
            ...draft,
            livePersonalDrawdown: liveGearAccountId != null,
            liveDrawdownType: liveGear.limitType,
            drawdownLimit: liveGear.limitAmountRaw
              ? sanitizeDrawdownLimitInput(liveGear.limitAmountRaw)
              : "",
          }
        : draft
    )
  }, [showControls, accountFilter, liveGearPersistedDrawdownKey, user?.id, propFirmAccount?.id])

  useEffect(() => {
    if (pageDataLoading || didHydrateDashboardPrefs.current) return
    didHydrateDashboardPrefs.current = true
    const demoExperience = isDashboardDemoExperience(user?.id)
    const p = loadDashboardGearPrefs()
    if (!p) {
      if (demoExperience) {
        setTimeFilter(DASHBOARD_DEMO_DEFAULT_TIME_FILTER)
        setHasUserSelectedTimeframe(false)
      }
      return
    }

    const userSelectedTimeframe = demoExperience
      ? false
      : inferredUserSelectedDashboardTimeframe(p)
    setHasUserSelectedTimeframe(userSelectedTimeframe)

    const {
      timeFilter: hydratedTimeFilter,
      accountFilter: hydratedAccountFilter,
      accountTypeFilter: hydratedAccountTypeFilter,
    } = sanitizeHydratedDashboardFilters({
      prefs: p,
      trades: tradesExcludingBacktest,
      accountRows,
      accountById,
      copyGroups,
    })

    if (demoExperience) {
      setTimeFilter(DASHBOARD_DEMO_DEFAULT_TIME_FILTER)
    } else if (userSelectedTimeframe) {
      setTimeFilter(hydratedTimeFilter)
    } else {
      setTimeFilter(DASHBOARD_DEFAULT_TIME_FILTER)
    }
    setAccountFilter(hydratedAccountFilter)
    setAccountTypeFilter(hydratedAccountTypeFilter)

    const filtersChanged =
      (userSelectedTimeframe && hydratedTimeFilter !== p.timeFilter) ||
      hydratedAccountFilter !== p.accountFilter ||
      hydratedAccountTypeFilter !== p.accountTypeFilter

    if (typeof p.showPublicOnly === "boolean") setShowPublicOnly(p.showPublicOnly)
    if (typeof p.showEquity === "boolean") setShowEquity(p.showEquity)
    if (typeof p.showDrawdown === "boolean") setShowDrawdown(p.showDrawdown)
    if (typeof p.showInsights === "boolean") setShowInsights(p.showInsights)
    if (typeof p.showSessions === "boolean") setShowSessions(p.showSessions)
    if (typeof p.showBestSetup === "boolean") setShowBestSetup(p.showBestSetup)
    if (typeof p.showWorstSetup === "boolean") setShowWorstSetup(p.showWorstSetup)
    if (typeof p.showWarnings === "boolean") setShowWarnings(p.showWarnings)

    if (filtersChanged) {
      saveDashboardGearPrefs(
        mergeDashboardGearPrefs({
          timeFilter: userSelectedTimeframe
            ? hydratedTimeFilter
            : DASHBOARD_DEFAULT_TIME_FILTER,
          hasUserSelectedTimeframe: userSelectedTimeframe,
          accountFilter: hydratedAccountFilter,
          accountTypeFilter: hydratedAccountTypeFilter,
          showPublicOnly:
            typeof p.showPublicOnly === "boolean" ? p.showPublicOnly : false,
          showEquity: typeof p.showEquity === "boolean" ? p.showEquity : true,
          showDrawdown:
            typeof p.showDrawdown === "boolean" ? p.showDrawdown : true,
          showInsights:
            typeof p.showInsights === "boolean" ? p.showInsights : true,
          showSessions:
            typeof p.showSessions === "boolean" ? p.showSessions : true,
          showBestSetup:
            typeof p.showBestSetup === "boolean" ? p.showBestSetup : true,
          showWorstSetup:
            typeof p.showWorstSetup === "boolean" ? p.showWorstSetup : true,
          showWarnings:
            typeof p.showWarnings === "boolean" ? p.showWarnings : true,
        })
      )
    }
  }, [
    pageDataLoading,
    tradesExcludingBacktest,
    accountRows,
    accountById,
    copyGroups,
    user?.id,
  ])

  useEffect(() => {
    if (pageDataLoading || !didHydrateDashboardPrefs.current) return
    if (hasUserSelectedTimeframe) return
    if (isDashboardDemoExperience(user?.id)) {
      setTimeFilter(DASHBOARD_DEMO_DEFAULT_TIME_FILTER)
      return
    }
    const resolved = resolveInitialDashboardTimeframe({
      trades: tradesExcludingBacktest,
      accountFilter,
      accountTypeFilter,
      accountById,
      copyGroups,
    })
    setTimeFilter((current) => (current === resolved ? current : resolved))
  }, [
    pageDataLoading,
    hasUserSelectedTimeframe,
    tradesExcludingBacktest,
    accountFilter,
    accountTypeFilter,
    accountById,
    copyGroups,
    user?.id,
  ])

  // 🔥 MEMOIZED CALCULATIONS (PERFORMANCE BOOST)
  const {
    filteredTrades,
    totalTrades,
    winRate,
    totalPnL,
    avgRR,
    avgMaxRrReached,
    rrTargetAnalysis,
    biggestLoss,
    bestTrade,
    avgWin,
    avgLoss,
    winCount,
    lossCount,
    bestDay,
    worstDay,
    periodTradingDayCount,
    symbolPerformanceRows,
    longShortPerformance,
    holdTimeStats,
    maxDrawdown,
    sessionBuckets,
    bestSetup,
    insights,
    combinedInsights,
    worstInsight,
    warnings,
    equityDrawdownChartData,
    expectancyData,
    streakData,
    hourData,
    weekdayHeatmap,
    weekdayData,
    sessionPieData,
    insightBestSymbol,
    insightBestSymbolAvg,
    insightBestWeekday,
    insightBestWeekdayAvg,
    hasTradingDayTimeSource,
  } = useDashboardAnalyticsSource({
    deferredTradesExcludingBacktest,
    showPublicOnly,
    accountFilter,
    accountTypeFilter,
    timeFilter,
    selectedDate,
    customRangeStart,
    customRangeEnd,
    accountById,
    copyGroupAccountIds,
    userId: user?.id,
    copyGroups,
    accountShowInDropdowns,
  })

  const handleChartDrilldown = useCallback(
    (payload: {
      bucketLabel: string
      futuresWeekdayCalendar?: number
      entryHourET?: number
    }) => {
      writeDashboardChartDrilldown({
        scope: {
          accountFilter,
          accountTypeFilter,
          timeframe: timeFilter,
          selectedDate,
          customRangeStart,
          customRangeEnd,
          showPublicOnly,
        },
        bucketLabel: payload.bucketLabel,
        futuresWeekdayCalendar: payload.futuresWeekdayCalendar,
        entryHourET: payload.entryHourET,
      })
      router.push("/trades")
    },
    [
      accountFilter,
      accountTypeFilter,
      customRangeEnd,
      customRangeStart,
      router,
      selectedDate,
      showPublicOnly,
      timeFilter,
    ]
  )

  const psychologyScopeLabel = useMemo(
    () =>
      formatPsychologyDashboardScopeLabel({
        timeFilter,
        selectedDate,
        customRangeStart,
        customRangeEnd,
        accountFilter,
      }),
    [
      timeFilter,
      selectedDate,
      customRangeStart,
      customRangeEnd,
      accountFilter,
    ]
  )

  const scorecardAnalytics = useMemo(
    () => ({
      periodTradingDayCount,
      maxDrawdown,
      avgWin,
      avgLoss,
      totalTrades,
      postTripleLossWinRate: null as number | null,
    }),
    [periodTradingDayCount, maxDrawdown, avgWin, avgLoss, totalTrades]
  )

  const scorecardFilterFingerprint = useMemo(() => {
    if (!user?.id) return ""
    return buildDashboardScorecardFingerprint({
      userId: user.id,
      accountFilter,
      accountTypeFilter,
      timeFilter,
      selectedDate,
      customRangeStart,
      customRangeEnd,
      showPublicOnly,
      tradeCount: totalTrades,
    })
  }, [
    user?.id,
    accountFilter,
    accountTypeFilter,
    timeFilter,
    selectedDate,
    customRangeStart,
    customRangeEnd,
    showPublicOnly,
    totalTrades,
  ])

  useEffect(() => {
    writeScorecardLastScope({
      accountFilter,
      accountTypeFilter,
      timeFilter,
      selectedDate,
      customRangeStart,
      customRangeEnd,
      showPublicOnly,
    })
  }, [
    accountFilter,
    accountTypeFilter,
    timeFilter,
    selectedDate,
    customRangeStart,
    customRangeEnd,
    showPublicOnly,
  ])

  const { liveAccountValueState, liveEquityCurveState } =
    useDashboardLiveAccountBundle({
      userId: user?.id,
      accountFilter,
      accountById,
      propFirmAccountId: propFirmAccount?.id,
      timeFilter,
      selectedDate,
      customRangeStart,
      customRangeEnd,
    })

  const showPersonalDrawdownFloor =
    liveEquityCurveState.mode === "balance" &&
    liveEquityCurveState.status === "ready" &&
    liveEquityCurveState.hasPersonalDrawdownFloor

  const drawdownLimitLineY = null

  const equityChartData =
    liveEquityCurveState.mode === "balance" &&
    liveEquityCurveState.status === "ready"
      ? liveEquityCurveState.data
      : equityDrawdownChartData

  const equityCurveUsesAccountBalance =
    liveEquityCurveState.mode === "balance" &&
    liveEquityCurveState.status === "ready"

  useEffect(() => {
    if (accountFilter === "all") return
    if (accountsLoading && accounts.length === 0) return
    if (!isValidAccountFilterValue(accountFilter, accounts, copyGroups)) {
      setAccountFilter("all")
    }
  }, [accounts, accountFilter, copyGroups, accountsLoading])

  // 🔥 LOADING STATE (FIXES GLITCH)
  const showFreePlanAccountBanner = useMemo(() => {
    if (access !== "free" || !tradesExcludingBacktest.length) return false
    const keys = new Set(
      tradesExcludingBacktest.map((t) =>
        [
          String(t.account_type ?? "").toLowerCase().trim(),
          String(t.account_size ?? "").trim(),
          String(t.account_id ?? "").trim(),
        ].join("-")
      )
    )
    return keys.size >= 1
  }, [tradesExcludingBacktest, access])

  const dashboardHasCachedData =
    user?.id != null && getCachedTrades(user.id) != null

  const analyticsPending =
    deferredTradesExcludingBacktest !== tradesExcludingBacktest
  const statsStillLoading =
    (pageDataLoading || analyticsPending) && !dashboardHasCachedData

  useEffect(() => {
    if (statsStillLoading) return
    if (deferredSectionsReady) return

    if ("requestIdleCallback" in window) {
      const idleId = window.requestIdleCallback(
        () => setDeferredSectionsReady(true),
        { timeout: 1200 }
      )
      return () => window.cancelIdleCallback(idleId)
    }

    const timeoutId = globalThis.setTimeout(
      () => setDeferredSectionsReady(true),
      0
    )
    return () => globalThis.clearTimeout(timeoutId)
  }, [deferredSectionsReady, statsStillLoading])

  const dashboardInteractive =
    user?.id != null && (!pageDataLoading || dashboardHasCachedData)

  usePrefetchSecondaryRoutesWhenReady(dashboardInteractive)

  const hasNoTrades =
    !statsStillLoading &&
    tradesExcludingBacktest.length === 0 &&
    !tradesLoadError

  const onboardingCompletedForAutoShow = profile
    ? profile.onboarding_completed === true
    : checklistSignals.onboardingCompleted
  const hasSeenOnboardingCompletePopupForAutoShow =
    profile?.has_seen_onboarding_complete_popup === true ||
    checklistSignals.hasSeenOnboardingCompletePopup

  // Trades cache only ever HIDES the card sooner (e.g. right after the first
  // trade is logged, before the signals refetch lands) — it never shows it.
  const tradeCountForAutoShow = Math.max(
    checklistSignals.tradeCount,
    trades.length
  )

  // The checklist mounts only once completion state is definitively known:
  // signals resolved by the fetch or restored from the per-user session cache.
  // While unresolved, render nothing — completed users must never see a flash.
  const showOnboardingSection =
    checklistSignalsReady &&
    shouldAutoShowGettingStartedChecklist(user?.id, {
      onboardingCompleted: onboardingCompletedForAutoShow,
      allComplete: gettingStartedProgress.allComplete,
      hasSeenOnboardingCompletePopup: hasSeenOnboardingCompletePopupForAutoShow,
      tradeCount: tradeCountForAutoShow,
    })

  const renderGettingStartedChecklist = (options?: {
    showWelcomeHeading?: boolean
    variant?: "default" | "compact"
    defaultExpanded?: boolean
  }) =>
    showOnboardingSection && user?.id ? (
      <GettingStartedChecklist
        progress={gettingStartedProgress}
        userId={user.id}
        profileId={user.id ?? profile?.id}
        firstPrivateTradeId={checklistSignals.firstPrivateTradeId}
        onChecklistRefresh={() => void refreshChecklistSignals()}
        defaultExpanded={options?.defaultExpanded ?? true}
        showWelcomeHeading={options?.showWelcomeHeading === true}
        variant={options?.variant ?? "default"}
      />
    ) : null

  const handleEmptyJournalAddTrade = useCallback(() => {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("trade")
      return
    }
    openQuickTrade()
  }, [openQuickTrade])

  const handleEmptyJournalImport = useCallback(() => {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("save")
      return
    }
    openImport()
  }, [openImport])

  /** Desktop: dashboard card until first trade only. */
  const gettingStartedSection = (() => {
    const checklist = renderGettingStartedChecklist()
    return checklist ? (
      <div className="hidden md:block">{checklist}</div>
    ) : null
  })()

  /** Mobile: dashboard card until first trade only (then navbar entry). */
  const gettingStartedSectionMobile = (() => {
    const checklist = renderGettingStartedChecklist({
      showWelcomeHeading: true,
    })
    return checklist ? <div className="md:hidden">{checklist}</div> : null
  })()

  const currentStreak =
    streakData?.currentType === "loss"
      ? -Number(streakData.currentStreak || 0)
      : streakData?.currentType === "win"
        ? Number(streakData.currentStreak || 0)
        : 0

  const bestWinStreak = streakData?.maxWinStreak ?? 0

  const grossProfit = filteredTrades.reduce((sum, trade) => {
    const pnl = knownPnl(trade.pnl)
    return pnl != null && pnl > 0 ? sum + pnl : sum
  }, 0)

  const grossLoss = filteredTrades.reduce((sum, trade) => {
    const pnl = knownPnl(trade.pnl)
    return pnl != null && pnl < 0 ? sum + Math.abs(pnl) : sum
  }, 0)

  const profitFactor = grossLoss === 0 ? 0 : grossProfit / grossLoss
  const displayedProfitFactor = grossLoss === 0 ? null : profitFactor

  const dailyMap: Record<string, number> = {}

  filteredTrades.forEach((t) => {
    const date = getDashboardTradingDayKey(t)
    if (!date) return

    const pnl = knownPnl(t.pnl)
    if (pnl == null) return

    if (!dailyMap[date]) {
      dailyMap[date] = 0
    }

    dailyMap[date] += pnl
  })

  const dailyValues = Object.values(dailyMap)

  const avgDay =
    dailyValues.length > 0
      ? dailyValues.reduce((a, b) => a + b, 0) / dailyValues.length
      : 0

  const greenDays = dailyValues.filter((v) => v > 0).length

  const consistency =
    dailyValues.length > 0
      ? (greenDays / dailyValues.length) * 100
      : 0

  async function saveDashboardGearPanel() {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("save")
      return
    }
    if (!user || !gearDraft) return

    const rawLimit = finalizeDrawdownLimitInput(gearDraft.drawdownLimit).trim()
    const n =
      rawLimit === "" || rawLimit === "."
        ? null
        : Number(finalizeDrawdownLimitInput(gearDraft.drawdownLimit))
    if (
      rawLimit !== "" &&
      rawLimit !== "." &&
      (n === null || !Number.isFinite(n) || n < 0)
    ) {
      alert(
        "Enter a valid non-negative dollar amount for drawdown limit, or leave blank to clear."
      )
      return
    }

    setSavingGearSettings(true)

    const gearLiveAccountId = resolveDashboardLiveSingleAccountId({
      userId: user.id,
      accountFilter: gearDraft.accountFilter,
      accountById,
      propFirmAccountId: propFirmAccount?.id,
    })

    const perAccountDrawdownSave =
      gearDraft.livePersonalDrawdown ||
      (gearDraft.accountFilter !== "all" &&
        !isCopyGroupFilterValue(gearDraft.accountFilter))

    if (perAccountDrawdownSave) {
      if (!gearLiveAccountId) {
        setSavingGearSettings(false)
        alert(
          "Could not save drawdown settings: select a single Live account (not Prop Firm or All Accounts)."
        )
        return
      }
      const liveConfig: LivePersonalDrawdownConfig | null =
        n != null && n > 0
          ? {
              limitAmount: n,
              limitType: gearDraft.liveDrawdownType,
            }
          : null
      const liveResult = await saveLivePersonalDrawdownConfig(
        supabase,
        user.id,
        gearLiveAccountId,
        liveConfig
      )
      setSavingGearSettings(false)
      if (!liveResult.ok) {
        alert(liveResult.message)
        return
      }
      upsertAccountInCache(user.id, {
        id: liveResult.row.id,
        max_drawdown: liveResult.row.max_drawdown,
        drawdown_type: liveResult.row.drawdown_type,
      })
      invalidateDashboardBootstrap(user.id)
    } else {
      const { error } = await supabase
        .from("profiles")
        .update({ max_drawdown_limit: n })
        .eq("id", user.id)
      setSavingGearSettings(false)

      if (error) {
        alert(toUserFacingErrorMessage(error))
        return
      }

      const { error: mirrorErr } = await mirrorAccountSettingsMaxDrawdownLimit(
        supabase,
        user.id,
        n
      )
      if (mirrorErr) {
        console.error("mirror account_settings.max_drawdown_limit:", mirrorErr)
      }

      setProfile((p) => (p ? { ...p, max_drawdown_limit: n } : p))
    }

    const nextAccount = sanitizeDashboardAccountFilter(
      gearDraft.accountFilter,
      accounts,
      copyGroups
    )

    setHasUserSelectedTimeframe(true)
    setTimeFilter(gearDraft.timeFilter)
    setAccountFilter(nextAccount)
    setAccountTypeFilter(gearDraft.accountTypeFilter)
    setShowPublicOnly(gearDraft.showPublicOnly)
    setShowEquity(gearDraft.showEquity)
    setShowDrawdown(gearDraft.showDrawdown)
    setShowInsights(gearDraft.showInsights)
    setShowSessions(gearDraft.showSessions)
    setShowBestSetup(gearDraft.showBestSetup)
    setShowWorstSetup(gearDraft.showWorstSetup)
    setShowWarnings(gearDraft.showWarnings)

    saveDashboardGearPrefs(
      mergeDashboardGearPrefs({
        timeFilter: gearDraft.timeFilter,
        hasUserSelectedTimeframe: true,
        accountFilter: nextAccount,
        accountTypeFilter: gearDraft.accountTypeFilter,
        showPublicOnly: gearDraft.showPublicOnly,
        showEquity: gearDraft.showEquity,
        showDrawdown: gearDraft.showDrawdown,
        showInsights: gearDraft.showInsights,
        showSessions: gearDraft.showSessions,
        showBestSetup: gearDraft.showBestSetup,
        showWorstSetup: gearDraft.showWorstSetup,
        showWarnings: gearDraft.showWarnings,
      })
    )

    setShowControls(false)
  }

  function cancelDashboardGearPanel() {
    setShowControls(false)
    setEquityDrawdownSheetOpen(false)
  }

  const equitySettingsLiveAccountId = useMemo(
    () =>
      resolveDashboardLiveSingleAccountId({
        userId: user?.id,
        accountFilter,
        accountById,
        propFirmAccountId: propFirmAccount?.id,
      }),
    [user?.id, accountFilter, accountById, propFirmAccount?.id]
  )

  const canConfigureEquityDrawdownSettings = useMemo(() => {
    if (!equitySettingsLiveAccountId) return false
    const acc = accountById[equitySettingsLiveAccountId]
    return Boolean(acc && supportsLiveWithdrawal(acc))
  }, [equitySettingsLiveAccountId, accountById])

  const equitySettingsAccountName =
    (equitySettingsLiveAccountId &&
      accountById[equitySettingsLiveAccountId]?.name) ||
    "Live account"

  const hydrateGearDraftFromDashboard = useCallback(() => {
    const liveGearAccountId = resolveDashboardLiveSingleAccountId({
      userId: user?.id,
      accountFilter,
      accountById,
      propFirmAccountId: propFirmAccount?.id,
    })
    const liveGearAccount = liveGearAccountId
      ? accountById[liveGearAccountId]
      : null
    const liveGear = readLivePersonalDrawdownGearFromAccount(liveGearAccount)
    setGearDraft({
      timeFilter,
      accountFilter,
      accountTypeFilter,
      showPublicOnly,
      showEquity,
      showDrawdown,
      showInsights,
      showSessions,
      showBestSetup,
      showWorstSetup,
      showWarnings,
      livePersonalDrawdown: liveGearAccountId != null,
      liveDrawdownType: liveGear.limitType,
      drawdownLimit: liveGear.limitAmountRaw
        ? sanitizeDrawdownLimitInput(liveGear.limitAmountRaw)
        : "",
    })
  }, [
    user?.id,
    accountFilter,
    accountById,
    propFirmAccount?.id,
    timeFilter,
    accountTypeFilter,
    showPublicOnly,
    showEquity,
    showDrawdown,
    showInsights,
    showSessions,
    showBestSetup,
    showWorstSetup,
    showWarnings,
  ])

  const openEquityDrawdownSettings = useCallback(() => {
    if (!canConfigureEquityDrawdownSettings) return
    hydrateGearDraftFromDashboard()
    setEquityDrawdownSheetOpen(true)
  }, [canConfigureEquityDrawdownSettings, hydrateGearDraftFromDashboard])

  const recentTradesList = useMemo(
    () =>
      (filteredTrades || [])
        .slice()
        .sort(
          (a, b) =>
            new Date(b.created_at as string).getTime() -
            new Date(a.created_at as string).getTime()
        )
        .slice(0, 5),
    [filteredTrades]
  )

  const handleSelectRecentTrade = useCallback(
    (trade: DashboardTradeRow) => {
      void import("@/lib/nativeHaptics").then(({ hapticLight }) => {
        hapticLight("open-trade")
      })
      setEditingTrade(trade)
    },
    [setEditingTrade]
  )

  const recentTradesSection = (
    <DashboardRecentTrades
      trades={recentTradesList}
      hasAnyTrades={tradesExcludingBacktest.length > 0}
      onSelectTrade={handleSelectRecentTrade}
    />
  )

  const recentTradesJournal = (
    <div className="tt-dash-desktop-v1">
      <DashboardRecentTrades
        presentation="journal"
        trades={recentTradesList}
        hasAnyTrades={tradesExcludingBacktest.length > 0}
        onSelectTrade={handleSelectRecentTrade}
      />
    </div>
  )

  const timeframeLabel = syncTimeframeDisplayLabel(timeFilter, selectedDate)
  const dashboardUserIsPro = proFeatureUnlocked

  const psychologyGuardrails = useDashboardPsychologyGuardrails(
    user?.id,
    filteredTrades,
    Boolean(user?.id && totalTrades > 0)
  )

  const psychologyGuardrailsSection = (
    <DashboardV2PsychologyGuardrails
      notices={psychologyGuardrails.notices}
      loading={psychologyGuardrails.loading}
      onDismiss={psychologyGuardrails.dismiss}
    />
  )

  const tradingRulesEnabled = Boolean(user?.id && totalTrades > 0)

  const tradingScorecardSection =
    user?.id && totalTrades > 0 && deferredSectionsReady ? (
      <div className="tt-dash-v2-discipline-grid">
        <DashboardTradingScorecard
          userId={user.id}
          filteredTrades={filteredTrades}
          tradesReady={!statsStillLoading || dashboardHasCachedData}
          scopeLabel={psychologyScopeLabel}
          proFeatureUnlocked={proFeatureUnlocked}
          analytics={scorecardAnalytics}
          filterFingerprint={scorecardFilterFingerprint}
          scopeFilters={{
            accountFilter,
            accountTypeFilter,
            timeFilter,
            selectedDate,
            customRangeStart,
            customRangeEnd,
            showPublicOnly,
          }}
        />
        <div className="hidden h-full min-h-0 md:flex md:flex-col">
          <DashboardV2TradingRulesSection
            userId={user.id}
            trades={filteredTrades}
            enabled={tradingRulesEnabled}
            onOpenTrade={(id) => {
              const trade = filteredTrades.find((row) => String(row.id) === id)
              if (trade) handleSelectRecentTrade(trade)
            }}
          />
        </div>
      </div>
    ) : null

  const mobileTradingRulesSection =
    user?.id && totalTrades > 0 && deferredSectionsReady ? (
      <div className="md:hidden">
        <DashboardV2TradingRulesSection
          userId={user.id}
          trades={filteredTrades}
          enabled={tradingRulesEnabled}
          onOpenTrade={(id) => handleSelectRecentTrade({ id } as DashboardTradeRow)}
        />
      </div>
    ) : null

  const dashboardLiveAccountValueHero = liveAccountValueState.visible ? (
    <DashboardLiveAccountValueMetric
      state={liveAccountValueState}
      variant="hero"
    />
  ) : null

  const dashboardLiveAccountValueMobile = liveAccountValueState.visible ? (
    <DashboardLiveAccountValueMetric
      state={liveAccountValueState}
      variant="compact"
    />
  ) : null

  const sharedTerminalMetrics = {
    isPro: dashboardUserIsPro,
    deferredSectionsReady,
    timeframeLabel,
    totalTrades,
    totalPnL,
    winRate,
    winCount,
    lossCount,
    profitFactor: displayedProfitFactor,
    avgRR,
    avgMaxRrReached,
    expectancyData,
    bestDay,
    bestTrade,
    avgWin,
    avgLoss,
    biggestLoss,
    worstDay,
    periodTradingDayCount,
    maxDrawdown,
    showDrawdown,
    bestWinStreak,
    streakData,
    showEquity,
    equityData: equityChartData,
    equityCurveUsesAccountBalance,
    showPersonalDrawdownFloor,
    showSessions,
    sessionBuckets,
    sessionPieData,
    weekdayData,
    weekdayHeatmap,
    hourData,
    longShortPerformance,
    holdTimeStats,
    liveAccountValue: dashboardLiveAccountValueHero,
    drawdownLimitLineY,
    totalWithdrawalsAmount,
    onChartDrilldown: handleChartDrilldown,
  }

  const dashboardV2Hero = (
    <DashboardV2HeroPerformance
      {...sharedTerminalMetrics}
      totalPnL={totalPnL}
      winRate={winRate}
      profitFactor={displayedProfitFactor}
      avgRR={avgRR}
      avgMaxRrReached={avgMaxRrReached}
      expectancyData={expectancyData}
      avgWin={avgWin}
      avgLoss={avgLoss}
      bestTrade={bestTrade}
      biggestLoss={biggestLoss}
      worstDay={worstDay}
      periodTradingDayCount={periodTradingDayCount}
      showEquity={showEquity}
      equityData={equityChartData}
      equityCurveUsesAccountBalance={equityCurveUsesAccountBalance}
      showPersonalDrawdownFloor={showPersonalDrawdownFloor}
      drawdownLimitLineY={drawdownLimitLineY}
      liveAccountValue={dashboardLiveAccountValueHero}
      totalWithdrawalsAmount={totalWithdrawalsAmount}
      holdTimeStats={holdTimeStats}
      maxDrawdown={maxDrawdown}
      showDrawdown={showDrawdown}
      canConfigureDrawdown={canConfigureEquityDrawdownSettings}
      onOpenDrawdownSettings={openEquityDrawdownSettings}
    />
  )

  const dashboardV2Charts = (
    <DashboardV2ChartsMosaic
      {...sharedTerminalMetrics}
      symbolPerformanceRows={symbolPerformanceRows}
      hasAnyTrades={tradesExcludingBacktest.length > 0}
    />
  )

  const propFirmOverview =
    dashboardUserIsPro && propFirmAccount ? (
      <DashboardPropFirmDetails
        account={propFirmAccount}
        trades={propFirmTrades}
        userId={user?.id ?? null}
      />
    ) : null

  const dashboardDesktopInsights = (
    <div className="tt-dash-v2-insights tt-dash-v2-stack hidden md:flex">
      <DashboardInsights
        showInsights={showInsights}
        showBestSetup={showBestSetup}
        showWorstSetup={showWorstSetup}
        showWarnings={showWarnings}
        totalTrades={totalTrades}
        hasTradingDayTimeSource={hasTradingDayTimeSource}
        insights={insights}
        combinedInsights={combinedInsights}
        worstInsight={worstInsight}
        warnings={warnings}
        insightBestSymbol={insightBestSymbol}
        insightBestSymbolAvg={insightBestSymbolAvg}
        insightBestWeekday={insightBestWeekday}
        insightBestWeekdayAvg={insightBestWeekdayAvg}
        bestSetup={bestSetup}
      />
      <DashboardPsychologyInsightsSlot slot="desktop" />
    </div>
  )

  const dashboardRiskMetricSlots = {
    liveAccountValue: dashboardLiveAccountValueMobile,
  }

  if (statsStillLoading) {
    return (
      <>
        <FeedbackModal {...feedbackModalProps} />
        <NativeIosPullToRefresh onRefresh={refreshDashboardData}>
          <SkeletonDashboardPage />
        </NativeIosPullToRefresh>
      </>
    )
  }

  return (
    <>
      <FeedbackModal {...feedbackModalProps} />

      <NativeIosPullToRefresh onRefresh={refreshDashboardData}>
      <div
        data-tt-native-surface="dashboard"
        data-tt-dashboard-canvas=""
        data-tt-dashboard-v2=""
        className="w-full min-w-0 max-w-full overflow-x-hidden px-2.5 pb-3 pt-4 text-[color:var(--tt-text)] max-md:px-2 max-md:pb-2 max-md:pt-2 md:pb-10 md:pt-0"
      >

        <div className="tt-dash-workspace relative z-50 mx-auto w-full min-w-0 max-w-[1600px] md:px-6 xl:px-8 2xl:px-12">
          {user?.id ? (
            <DashboardFilters
              isPro={isPro}
              accounts={accounts}
              accountFilter={accountFilter}
              onAccountChange={setAccountFilter}
              copyGroups={copyGroups}
              accountTypeFilter={accountTypeFilter}
              onAccountTypeChange={setAccountTypeFilter}
              timeframe={timeFilter}
              onTimeframeChange={handleDashboardTimeframeChange}
              customRangeStart={customRangeStart}
              customRangeEnd={customRangeEnd}
              onCustomRangeApply={handleDashboardCustomRangeApply}
              selectedDate={selectedDate}
              onSelectedDateChange={handleDashboardSelectedDateChange}
              showPublicOnly={showPublicOnly}
              onTogglePublicOnly={() => setShowPublicOnly(!showPublicOnly)}
              onOpenPerformanceShare={() => {
                if (isExploreWriteBlocked()) {
                  requestDemoSignup("upload")
                  return
                }
                if (presentFeature("performance_exports")) return
                openPerformanceShare()
              }}
              onOpenQuickInput={() => {
                if (isExploreWriteBlocked()) {
                  requestDemoSignup("trade")
                  return
                }
                openQuickTrade()
              }}
              showControls={showControls}
              onToggleShowControls={() => setShowControls((prev) => !prev)}
              gearDraft={gearDraft}
              setGearDraft={setGearDraft}
              ddInputFocused={ddInputFocused}
              setDdInputFocused={setDdInputFocused}
              savingGearSettings={savingGearSettings}
              hasUser={Boolean(user)}
              onSaveGear={() => void saveDashboardGearPanel()}
              onCancelGear={cancelDashboardGearPanel}
              showShareControls
              showTradingReportButton={Boolean(user?.id && dashboardUserIsPro)}
              tradingReportDisabled={totalTrades === 0}
              performanceShareDisabled={totalTrades === 0}
              onOpenTradingReport={() => tradingReportsRef.current?.openReport()}
              showPropFirmLink={showPropFirmLink}
              onRequestCopyGroups={requestCopyGroups}
            />
          ) : null}
          <DashboardHeader
            showFreePlanAccountBanner={showFreePlanAccountBanner}
          />
        </div>

          <div className="tt-dash-workspace tt-dash-stack relative z-0 mx-auto flex w-full min-w-0 max-w-[1600px] flex-col gap-2 overflow-x-hidden max-md:gap-2 md:gap-3 md:px-6 xl:px-8 2xl:px-12">

  {user?.id ? (
    <div className="tt-dash-v2-quick-actions">
      <DailyCheckInDashboardSlot userId={user.id} />
      <DashboardBrokerIntegrationCard
        userId={user.id}
        onImportCsv={handleEmptyJournalImport}
      />
    </div>
  ) : null}

  {/* Large Founding Challenge card only until the first trade; afterwards it
      stays reachable from the navbar Getting Started entry. */}
  {user?.id &&
  deferredSectionsReady &&
  shouldShowProForLifeCard(profile) &&
  checklistSignalsReady &&
  checklistSignals.tradeCount === 0 ? (
    <div className="mt-4 md:mt-6">
      <TraxsProForLifeCard
        referralCode={profile?.referral_code}
        onAwarded={refreshProfile}
      />
    </div>
  ) : null}

  {user?.id ? (
    <TradingPreferenceDiscovery
      userId={user.id}
      hasTrade={tradesExcludingBacktest.length > 0}
      tradesReady={!tradesLoading}
      surface="dashboard"
      blocked={showQuickTrade || editingTrade != null || showImportModal}
    />
  ) : null}

  {gettingStartedSectionMobile}

      {totalTrades === 0 && !hasNoTrades ? (
    <>
      {gettingStartedSection}
      <EmptyState
        title="No trades match your filters"
        description="Try adjusting your account, mode, timeframe, or date filters to see your trades."
        className="rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] py-10 shadow-[var(--tt-shadow-card)] backdrop-blur-none"
      />
    </>
      ) : (
    <>
      {gettingStartedSection}
      {tradesLoadError && tradesExcludingBacktest.length === 0 ? (
        <EmptyState
          title="Couldn't load trades"
          description="Check your connection and try again."
          className="rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] py-10 shadow-[var(--tt-shadow-card)] backdrop-blur-none"
        />
      ) : null}
      {hasNoTrades ? (
        <DashboardJournalEmptyState
          onAddTrade={handleEmptyJournalAddTrade}
          onImportCsv={handleEmptyJournalImport}
          className="max-md:mt-0"
        />
      ) : null}
      {dashboardUserIsPro ? (
        <>
      {user?.id && deferredSectionsReady ? (
        <div className="contents">
        <DashboardTradingReports
          ref={tradingReportsRef}
          userId={user.id}
          trades={tradesExcludingBacktest}
        />
        </div>
      ) : null}
      <div className="tt-dash-v2-main hidden md:flex">
        {dashboardV2Hero}
        {propFirmOverview}
        {tradingScorecardSection}
        {dashboardV2Charts}
        {psychologyGuardrailsSection}
        {dashboardDesktopInsights}
      </div>
      <div className="md:hidden">{tradingScorecardSection}</div>
      {mobileTradingRulesSection}
  <DashboardCharts
    isPro
    deferredSectionsReady={deferredSectionsReady}
    equityData={equityChartData}
    equityCurveUsesAccountBalance={equityCurveUsesAccountBalance}
    weekdayData={weekdayData}
    weekdayHeatmap={weekdayHeatmap}
    onChartDrilldown={handleChartDrilldown}
    sessionPieData={sessionPieData}
    sessionBuckets={sessionBuckets}
    maxDrawdown={maxDrawdown}
    showDrawdown={showDrawdown}
    currentStreak={currentStreak}
    avgDay={avgDay}
    consistency={consistency}
    recentTrades={recentTradesSection}
    totalTrades={totalTrades}
    winRate={winRate}
    avgRR={avgRR}
    avgMaxRrReached={avgMaxRrReached}
    totalPnL={totalPnL}
    profitFactor={displayedProfitFactor}
    avgWin={avgWin}
    bestTrade={bestTrade}
    avgLoss={avgLoss}
    biggestLoss={biggestLoss}
    bestDay={bestDay}
    worstDay={worstDay}
    periodTradingDayCount={periodTradingDayCount}
    showEquity={showEquity}
    expectancyData={expectancyData}
    streakData={streakData}
    hourData={hourData}
    showSessions={showSessions}
    bestWinStreak={bestWinStreak}
    liveAccountValue={dashboardRiskMetricSlots.liveAccountValue}
    drawdownLimitLineY={drawdownLimitLineY}
    showPersonalDrawdownFloor={showPersonalDrawdownFloor}
    showEquityDrawdownSettings={canConfigureEquityDrawdownSettings}
    onOpenEquityDrawdownSettings={openEquityDrawdownSettings}
    timeframeLabel={timeframeLabel}
    winCount={winCount}
    lossCount={lossCount}
    rrTargetAnalysis={rrTargetAnalysis}
    payoutsTotal={dashboardPayoutsDisplayTotal}
    mobileProTabs={{
      symbolPerformanceRows,
      hasAnyTrades: tradesExcludingBacktest.length > 0,
      longShortPerformance,
      holdTimeStats,
      insightsProps: {
        showInsights,
        showBestSetup,
        showWorstSetup,
        showWarnings,
        totalTrades,
        hasTradingDayTimeSource,
        insights,
        combinedInsights,
        worstInsight,
        warnings,
        insightBestSymbol,
        insightBestSymbolAvg,
        insightBestWeekday,
        insightBestWeekdayAvg,
        bestSetup,
      },
      psychologyGuardrailsSlot: psychologyGuardrailsSection,
    }}
  />

  {!deferredSectionsReady ? (
    <div className="tt-dash-hide-desktop-v1 hidden md:block">
      <DashboardDeferredSectionsSkeleton />
    </div>
  ) : (
    <>
    {user?.id ? (
      <DashboardDesktopLower
        presentation="v2Journal"
        userId={user.id}
        reportTrades={tradesExcludingBacktest}
        onOpenReportPeriod={(key) => tradingReportsRef.current?.openPeriod(key)}
        onOpenPsychologyReport={(reportId) =>
          tradingReportsRef.current?.openPsychology(reportId)
        }
        symbolPerformanceRows={symbolPerformanceRows}
        rrTargetAnalysis={rrTargetAnalysis}
        hasAnyTrades={tradesExcludingBacktest.length > 0}
        longShortPerformance={longShortPerformance}
        holdTimeStats={holdTimeStats}
        totalTrades={totalTrades}
        showInsights={showInsights}
        showBestSetup={showBestSetup}
        showWorstSetup={showWorstSetup}
        showWarnings={showWarnings}
        insights={insights}
        combinedInsights={combinedInsights}
        worstInsight={worstInsight}
        warnings={warnings}
        insightBestSymbol={insightBestSymbol}
        insightBestSymbolAvg={insightBestSymbolAvg}
        insightBestWeekday={insightBestWeekday}
        insightBestWeekdayAvg={insightBestWeekdayAvg}
        bestSetup={bestSetup}
        recentTrades={recentTradesList}
        onSelectTrade={handleSelectRecentTrade}
      />
    ) : null}
      </>
    )}
      </>
    ) : (
      <>
          <div className="tt-dash-v2-main hidden md:flex">
            {dashboardV2Hero}
            {tradingScorecardSection}
            {dashboardV2Charts}
            {psychologyGuardrailsSection}
            {dashboardDesktopInsights}
          </div>
          <div className="md:hidden">{tradingScorecardSection}</div>
          {mobileTradingRulesSection}
          <DashboardCharts
            isPro={false}
            deferredSectionsReady={deferredSectionsReady}
            equityData={equityChartData}
            equityCurveUsesAccountBalance={equityCurveUsesAccountBalance}
            weekdayData={weekdayData}
            weekdayHeatmap={weekdayHeatmap}
            onChartDrilldown={handleChartDrilldown}
            sessionPieData={sessionPieData}
            sessionBuckets={sessionBuckets}
            maxDrawdown={maxDrawdown}
            showDrawdown={showDrawdown}
            currentStreak={currentStreak}
            avgDay={avgDay}
            consistency={consistency}
            recentTrades={recentTradesSection}
            totalTrades={totalTrades}
            winRate={winRate}
            avgRR={avgRR}
            avgMaxRrReached={avgMaxRrReached}
            totalPnL={totalPnL}
            profitFactor={displayedProfitFactor}
            avgWin={avgWin}
            bestTrade={bestTrade}
            avgLoss={avgLoss}
            biggestLoss={biggestLoss}
            bestDay={bestDay}
            worstDay={worstDay}
            periodTradingDayCount={periodTradingDayCount}
            showEquity={showEquity}
            expectancyData={expectancyData}
            streakData={streakData}
            hourData={hourData}
            showSessions={showSessions}
            bestWinStreak={bestWinStreak}
            liveAccountValue={dashboardRiskMetricSlots.liveAccountValue}
            drawdownLimitLineY={drawdownLimitLineY}
            showPersonalDrawdownFloor={showPersonalDrawdownFloor}
            payoutsTotal={dashboardPayoutsDisplayTotal}
            showEquityDrawdownSettings={canConfigureEquityDrawdownSettings}
            onOpenEquityDrawdownSettings={openEquityDrawdownSettings}
          />
          <div className="tt-dash-hide-desktop-v1">{recentTradesSection}</div>
          {recentTradesJournal}
          {access === "unknown" ? (
            <EntitlementStatusNotice
              status={entitlementStatus}
              onRetry={() => void refreshEntitlement()}
            />
          ) : deferredSectionsReady ? (
            <DashboardPremiumPreviewSection />
          ) : (
            <DashboardPremiumPreviewSkeleton />
          )}
        </>
      )}
    </>
      )}

  {user?.id && dashboardUserIsPro ? (
    <DashboardPsychologyInsightsPlacement
      placementKey={[
        statsStillLoading ? "loading" : "ready",
        hasNoTrades ? "empty" : "trades",
        totalTrades > 0 ? "visible" : "filtered",
        "pro",
        deferredSectionsReady ? "deferred" : "pending",
      ].join(":")}
    >
      <DashboardPsychologyInsights
        userId={user.id}
        trades={filteredTrades}
        tradesReady={!statsStillLoading || dashboardHasCachedData}
        scopeLabel={psychologyScopeLabel}
      />
    </DashboardPsychologyInsightsPlacement>
  ) : null}

          </div>
      </div>
      </NativeIosPullToRefresh>

      <MobileWebDashboardEquityDrawdownSettingsSheet
        open={equityDrawdownSheetOpen}
        accountName={equitySettingsAccountName}
        gearDraft={gearDraft}
        setGearDraft={setGearDraft}
        ddInputFocused={ddInputFocused}
        setDdInputFocused={setDdInputFocused}
        saving={savingGearSettings}
        hasUser={Boolean(user)}
        onSave={() => {
          void saveDashboardGearPanel()
          setEquityDrawdownSheetOpen(false)
        }}
        onCancel={() => {
          cancelDashboardGearPanel()
        }}
      />

      <DashboardModals
        importOpen={showImportModal}
        onImportComplete={() => void handleImportModalComplete()}
        performanceShareOpen={showPerformanceShare}
        onClosePerformanceShare={closePerformanceShare}
        performanceShareTrades={tradesForPerformanceSharePool}
        profile={profile}
        customRangeStart={customRangeStart}
        customRangeEnd={customRangeEnd}
        quickTradeOpen={showQuickTrade}
        userId={user?.id ?? null}
        onCloseQuickTrade={closeQuickTrade}
        selectedImage={selectedImage}
        editingTrade={editingTrade}
        sendTradeId={sendTradeId}
        onCloseImage={closeImage}
        onCloseTrade={closeTrade}
        onCloseSend={closeSend}
      />
    </>
  )
}
