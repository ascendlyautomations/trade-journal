"use client"

import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import "./backtestLabTheme.css"
import "./backtestV2Canvas.css"
import dynamic from "next/dynamic"
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { deleteUserTrade } from "@/lib/deleteTrade"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import TraxProFeaturePreviewCard from "@/app/components/monetization/TraxProFeaturePreviewCard"
import TraxProPreviewBanner from "@/app/components/monetization/TraxProPreviewBanner"
import { useTraxsProPreviewActive } from "@/lib/traxsProPreviewSession"
import { canMutateJournalInApp } from "@/lib/traxsProPreviewSession"
import { useProGate } from "@/lib/useProGate"
import Calendar from "@/components/Calendar"
import { ConfirmModal, useDeleteTradeConfirmation } from "../components/ui"
import { isDemoSupabaseBlocked } from "@/lib/demo/demoSupabaseGuard"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import { tradeAnalysisHref } from "@/lib/tradeAnalysisNavigation"
import { getDemoBacktestTrades } from "@/lib/demo/demoBacktest"
import { DEMO_PROFILE } from "@/lib/demo/fixtures"
import { loadBacktestLabOwnerTrades } from "@/lib/backtest/backtestLabTradeCache"
import { mapProjectedRows } from "@/lib/supabaseProjectedQuery"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { SkeletonBacktestPageContent } from "../components/ui/skeletons"
import ImageLightbox from "../components/ui/ImageLightbox"
import BacktestLabOverviewPanel from "@/app/components/backtest/BacktestLabOverviewPanel"
import BacktestLabStrategyLeaderboard from "@/app/components/backtest/BacktestLabStrategyLeaderboard"
import BacktestLabStrategyComparisonChart from "@/app/components/backtest/BacktestLabStrategyComparisonChart"
import BacktestLabInstrumentTable from "@/app/components/backtest/BacktestLabInstrumentTable"
import BacktestLabReviewSection from "@/app/components/backtest/BacktestLabReviewSection"
import BacktestLabTabs, {
  backtestLabTabPanelId,
  type BacktestLabTab,
} from "@/app/components/backtest/BacktestLabTabs"
import BacktestLabToolbar, {
  buildBacktestAccountFilterOptions,
} from "@/app/components/backtest/BacktestLabToolbar"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import { createBacktestLabLoadGuard } from "@/lib/backtest/backtestLabLoadGuard"
import {
  applyBacktestLabFilters,
  BACKTEST_LAB_FILTER_ALL,
  computeTradeExpectancy,
  distinctBacktestStrategyGroups,
  distinctBacktestTickers,
  formatBacktestLabFilterDateRangeLabel,
  normalizeBacktestLabFilterDate,
  pickDefaultBacktestAccountId,
  selectBacktestTrades,
  type BacktestLabFilterState,
} from "@/lib/backtestLabFilters"
import {
  buildBacktestInstrumentLeaderboard,
  buildBacktestStrategyLeaderboard,
} from "@/lib/backtestLabAnalytics"
import { buildBacktestLabEquityChartData } from "@/lib/backtestLabEquityCurve"
import { compareDashboardTradesChronological } from "@/lib/dashboardTradeDate"
import { computeMaxDrawdown } from "@/lib/dashboardMaxDrawdown"
import { computePeriodTradeStats } from "@/lib/periodTradeStats"
import { ensureAccountsLoaded, getCachedAccounts } from "@/lib/appDataCache"
import {
  backtestStrategyPresetLabels,
  canonicalBacktestStrategyLabel,
  isBacktestTradeNeedsReview,
} from "@/lib/backtestLabReview"
import { updateBacktestTradeReviewed } from "@/lib/backtestLabReviewActions"
import { useToast } from "@/app/components/ui"

const InputTradeForm = dynamic(() => import("../components/InputTradeForm"), {
  ssr: false,
})
const PerformanceShareModal = dynamic(
  () => import("../components/PerformanceShareModal"),
  { ssr: false }
)

type BacktestTrade = Record<string, unknown> & {
  id: string
  strategy?: string | null
  pnl?: number | null
  rr?: number | null
  created_at: string
}

const DEFAULT_FILTERS: BacktestLabFilterState = {
  accountId: BACKTEST_LAB_FILTER_ALL,
  strategy: BACKTEST_LAB_FILTER_ALL,
  ticker: BACKTEST_LAB_FILTER_ALL,
  dateStart: "",
  dateEnd: "",
  result: "all",
  review: "all",
  documentation: "all",
}

export default function BacktestPage() {
  useScrollPageTopOnMount()
  const router = useRouter()
  const loadGuardRef = useRef(createBacktestLabLoadGuard())
  const toast = useToast()
  const { user, profile: contextProfile } = useUserProfile()
  const {
    verifiedTraxPro,
    restrictsPremiumFeatures,
    showsEntitlementVerification,
    entitlementStatus,
    refreshEntitlement,
  } = useProGate(contextProfile)
  const backtestPreviewActive = useTraxsProPreviewActive("backtestLab")
  const previewReadOnly = restrictsPremiumFeatures && backtestPreviewActive
  const [allBacktestTrades, setAllBacktestTrades] = useState<BacktestTrade[]>(
    []
  )
  const [accounts, setAccounts] = useState<Record<string, unknown>[]>([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState<BacktestLabFilterState>(DEFAULT_FILTERS)
  const [editingTrade, setEditingTrade] = useState<BacktestTrade | null>(null)
  const [showLogTrade, setShowLogTrade] = useState(false)
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [showPerformanceShare, setShowPerformanceShare] = useState(false)
  const [proLocked, setProLocked] = useState(false)
  const [shareProfile, setShareProfile] = useState<{
    referral_code?: string | null
  } | null>(null)
  const [activeTab, setActiveTab] = useState<BacktestLabTab>("overview")
  const [tradesViewMode, setTradesViewMode] = useState<"list" | "groups">(
    "list"
  )
  const [reviewBusyId, setReviewBusyId] = useState<string | null>(null)

  const loadBacktests = useCallback(async (options?: { force?: boolean }) => {
    if (isDemoSupabaseBlocked() && user?.id) {
      setShareProfile({ referral_code: DEMO_PROFILE.referral_code })
      setAllBacktestTrades(getDemoBacktestTrades() as BacktestTrade[])
      setAccounts([])
      setProLocked(false)
      setLoading(false)
      return
    }

    if (!user?.id) {
      router.push("/login")
      setLoading(false)
      return
    }

    if (verifiedTraxPro) {
      setProLocked(false)
      setShareProfile(
        contextProfile?.referral_code != null
          ? { referral_code: contextProfile.referral_code }
          : null
      )
    } else if (restrictsPremiumFeatures && !backtestPreviewActive) {
      setProLocked(true)
      setLoading(false)
      return
    } else if (previewReadOnly) {
      setShareProfile(null)
      setAllBacktestTrades(getDemoBacktestTrades() as BacktestTrade[])
      setAccounts([])
      setProLocked(false)
      setLoading(false)
      return
    } else {
      setProLocked(false)
      setShareProfile(
        contextProfile?.referral_code != null
          ? { referral_code: contextProfile.referral_code }
          : null
      )
    }

    const loadToken = loadGuardRef.current.bump()

    const [{ backtestRows, error: tradesError }, accountRows] =
      await Promise.all([
        loadBacktestLabOwnerTrades({
          client: supabase,
          userId: user.id,
          force: options?.force === true,
        }),
        getCachedAccounts(user.id) ??
          ensureAccountsLoaded(supabase, user.id).catch(() => []),
      ])

    if (!loadGuardRef.current.isCurrent(loadToken)) return

    if (tradesError) {
      console.error("backtest trades load:", tradesError)
      setLoading(false)
      return
    }

    const sortedBacktest = [...backtestRows].sort(
      (a, b) => -compareDashboardTradesChronological(a, b)
    )

    setAllBacktestTrades(
      mapProjectedRows(sortedBacktest, (row) => row as BacktestTrade)
    )
    setAccounts(Array.isArray(accountRows) ? accountRows : [])
    setLoading(false)
  }, [
    backtestPreviewActive,
    contextProfile?.referral_code,
    previewReadOnly,
    restrictsPremiumFeatures,
    router,
    user?.id,
    verifiedTraxPro,
  ])

  useEffect(() => {
    if (isDemoSupabaseBlocked() && !user?.id) return
    if (showsEntitlementVerification) return
    void loadBacktests()
  }, [user?.id, showsEntitlementVerification, verifiedTraxPro, loadBacktests])

  const filteredTrades = useMemo(
    () => applyBacktestLabFilters(allBacktestTrades, filters),
    [allBacktestTrades, filters]
  )

  const strategyGroups = useMemo(
    () => distinctBacktestStrategyGroups(allBacktestTrades),
    [allBacktestTrades]
  )

  const analyticsTrades = useMemo(
    () =>
      applyBacktestLabFilters(allBacktestTrades, filters, {
        omitStrategy: true,
      }),
    [allBacktestTrades, filters]
  )

  const strategyLeaderboardRows = useMemo(
    () => buildBacktestStrategyLeaderboard(analyticsTrades, strategyGroups),
    [analyticsTrades, strategyGroups]
  )

  const instrumentLeaderboardRows = useMemo(
    () => buildBacktestInstrumentLeaderboard(analyticsTrades),
    [analyticsTrades]
  )

  const reportDateRangeLabel = useMemo(
    () => formatBacktestLabFilterDateRangeLabel(filters),
    [filters]
  )

  const selectedStrategyKey =
    filters.strategy === BACKTEST_LAB_FILTER_ALL ? null : filters.strategy

  const tickerOptions = useMemo(
    () => distinctBacktestTickers(allBacktestTrades),
    [allBacktestTrades]
  )

  const accountFilterOptions = useMemo(
    () => buildBacktestAccountFilterOptions(allBacktestTrades, accounts),
    [allBacktestTrades, accounts]
  )

  const defaultBacktestAccountId = useMemo(
    () => pickDefaultBacktestAccountId(accounts),
    [accounts]
  )

  const periodStats = useMemo(
    () => computePeriodTradeStats(filteredTrades),
    [filteredTrades]
  )

  const expectancy = useMemo(
    () => computeTradeExpectancy(filteredTrades),
    [filteredTrades]
  )

  const maxDrawdown = useMemo(
    () => computeMaxDrawdown(filteredTrades),
    [filteredTrades]
  )

  const equityChartData = useMemo(
    () => buildBacktestLabEquityChartData(filteredTrades),
    [filteredTrades]
  )

  const strategyPresetLabels = useMemo(
    () => backtestStrategyPresetLabels(strategyGroups),
    [strategyGroups]
  )

  const normalizeStrategyValue = useCallback(
    (raw: string) => canonicalBacktestStrategyLabel(raw, strategyGroups),
    [strategyGroups]
  )

  const needsReviewCount = useMemo(
    () =>
      allBacktestTrades.filter((t) => isBacktestTradeNeedsReview(t)).length,
    [allBacktestTrades]
  )

  const handleToggleReviewed = useCallback(
    async (tradeId: string, reviewed: boolean) => {
      if (isDemoSupabaseBlocked()) {
        setAllBacktestTrades((prev) =>
          prev.map((t) => (t.id === tradeId ? { ...t, reviewed } : t))
        )
        return
      }
      if (!user?.id) return
      setReviewBusyId(tradeId)
      const result = await updateBacktestTradeReviewed(
        supabase,
        tradeId,
        user.id,
        reviewed
      )
      setReviewBusyId(null)
      if (!result.ok) {
        toast.error("Could not update review status.")
        return
      }
      setAllBacktestTrades((prev) =>
        prev.map((t) => (t.id === tradeId ? { ...t, reviewed } : t))
      )
    },
    [user?.id, toast]
  )

  const performDeleteTrade = useCallback(async (id: string) => {
    if (previewReadOnly || !canMutateJournalInApp()) return
    if (isExploreWriteBlocked()) {
      requestDemoSignup("delete")
      return
    }
    await deleteUserTrade(supabase, id)
    setAllBacktestTrades((prev) => prev.filter((t) => t.id !== id))
  }, [previewReadOnly])

  const handleEditTrade = useCallback((trade: Record<string, unknown>) => {
    if (previewReadOnly || !canMutateJournalInApp()) return
    if (isExploreWriteBlocked()) {
      requestDemoSignup("edit")
      return
    }
    setEditingTrade(trade as BacktestTrade)
  }, [])

  const handleSendTrade = useCallback((_trade: Record<string, unknown>) => {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("trade")
    }
  }, [previewReadOnly])

  const handleAnalyzeTrade = useCallback(
    (trade: Record<string, unknown>) => {
      if (previewReadOnly) return
      if (isExploreWriteBlocked()) {
        requestDemoSignup("ai")
        return
      }
      router.push(tradeAnalysisHref(String(trade.id)))
    },
    [router]
  )

  const { requestDelete: deleteTrade, confirmModalProps } =
    useDeleteTradeConfirmation(performDeleteTrade)

  const openLogBacktestTrade = useCallback(() => {
    if (previewReadOnly || !canMutateJournalInApp()) return
    if (isExploreWriteBlocked()) {
      requestDemoSignup("save")
      return
    }
    setShowLogTrade(true)
  }, [previewReadOnly])

  const pageShell = (children: ReactNode) => (
    <main
      data-tt-backtest-v2
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className={`tt-backtest-v2-page tt-backtest-lab min-w-0 w-full ${AUTH_PAGE_CONTAINER_CLASS}`}
    >
      <div className="tt-backtest-v2-inner">{children}</div>
    </main>
  )

  if (showsEntitlementVerification) {
    return pageShell(
      <div className="mx-auto max-w-lg px-3 py-8 md:px-0">
        <EntitlementStatusNotice
          status={entitlementStatus}
          onRetry={() => void refreshEntitlement()}
        />
      </div>
    )
  }

  if (proLocked) {
    return pageShell(
      <div className="mx-auto max-w-lg px-3 py-8 md:px-0">
        <TraxProFeaturePreviewCard
          variant="page"
          showBackLink
          title="Backtest Lab"
          message="Replay sessions, compare strategies, and review simulated trades with TraxPro."
          feature="backtest_lab"
          testId="backtest.gate"
        />
      </div>
    )
  }

  return (
    <>
      {pageShell(
        <div className="tt-backtest-v2-stack min-w-0">
          {previewReadOnly ? (
            <TraxProPreviewBanner feature="backtest_lab" className="mb-4" />
          ) : null}
          <BacktestLabToolbar
            filters={filters}
            onFiltersChange={setFilters}
            accountOptions={accountFilterOptions}
            strategyGroups={strategyGroups}
            tickerOptions={tickerOptions}
            onLogTrade={openLogBacktestTrade}
            onShare={() => setShowPerformanceShare(true)}
          />

          {loading ? (
            <SkeletonBacktestPageContent />
          ) : (
            <>
              <BacktestLabTabs
                value={activeTab}
                onChange={setActiveTab}
                needsReviewCount={needsReviewCount}
              />

              {activeTab === "overview" ? (
                <div
                  id={backtestLabTabPanelId("overview")}
                  role="tabpanel"
                  className="min-w-0"
                >
                  <BacktestLabOverviewPanel
                    periodStats={periodStats}
                    expectancy={expectancy}
                    maxDrawdown={maxDrawdown}
                    equityChartData={equityChartData}
                    proFeatureUnlocked={verifiedTraxPro}
                    filteredTrades={filteredTrades}
                    reportDateRangeLabel={reportDateRangeLabel}
                    viewerUserId={user?.id}
                    onLogTrade={openLogBacktestTrade}
                  />
                </div>
              ) : null}

              {activeTab === "strategies" ? (
                <div
                  id={backtestLabTabPanelId("strategies")}
                  role="tabpanel"
                  className="space-y-2"
                >
                  <BacktestLabStrategyLeaderboard
                    rows={strategyLeaderboardRows}
                    selectedStrategyKey={selectedStrategyKey}
                    onSelectStrategy={(key) => {
                      setFilters((prev) => ({ ...prev, strategy: key }))
                      setActiveTab("trades")
                    }}
                  />

                  <BacktestLabStrategyComparisonChart
                    strategyRows={strategyLeaderboardRows}
                  />

                  <BacktestLabInstrumentTable rows={instrumentLeaderboardRows} />
                </div>
              ) : null}

              {activeTab === "calendar" ? (
                <div id={backtestLabTabPanelId("calendar")} role="tabpanel">
                  <h2 className="backtest-lab-section-title text-base md:text-lg">
                    Backtest calendar
                  </h2>
                  <Calendar trades={filteredTrades as any} />
                </div>
              ) : null}

              {activeTab === "trades" ? (
                <div id={backtestLabTabPanelId("trades")} role="tabpanel">
                  <BacktestLabReviewSection
                    trades={filteredTrades}
                    filters={filters}
                    onFiltersChange={setFilters}
                    strategyGroups={strategyGroups}
                    shareProfile={shareProfile}
                    onEdit={handleEditTrade}
                    onDelete={(id) => void deleteTrade(id)}
                    onSendClick={handleSendTrade}
                    onAnalyze={handleAnalyzeTrade}
                    onImageClick={(url) => setSelectedImage(url)}
                    onToggleReviewed={(id, reviewed) =>
                      void handleToggleReviewed(id, reviewed)
                    }
                    reviewBusyId={reviewBusyId}
                    viewMode={tradesViewMode}
                    onViewModeChange={setTradesViewMode}
                  />
                </div>
              ) : null}
            </>
          )}
        </div>
      )}

      <ImageLightbox
        imageUrl={selectedImage}
        onClose={() => setSelectedImage(null)}
      />

      {showLogTrade ? (
        <InputTradeForm
          key="backtest-log-new"
          initialAccountId={defaultBacktestAccountId}
          openAsModal
          modalTitle="Log Backtest Trade"
          strategySuggestions={strategyPresetLabels}
          normalizeStrategyValue={normalizeStrategyValue}
          createAsUnreviewed
          accountPickerScope="backtest_only"
          onClose={() => setShowLogTrade(false)}
          onSave={() => {
            if (isExploreWriteBlocked()) {
              requestDemoSignup("save")
              setShowLogTrade(false)
              return
            }
            void loadBacktests({ force: true })
            setShowLogTrade(false)
          }}
        />
      ) : null}

      {editingTrade ? (
        <InputTradeForm
          key={String(editingTrade.id)}
          existingTrade={editingTrade}
          strategySuggestions={strategyPresetLabels}
          normalizeStrategyValue={normalizeStrategyValue}
          accountPickerScope="backtest_only"
          onClose={() => setEditingTrade(null)}
          onSave={() => {
            if (isExploreWriteBlocked()) {
              requestDemoSignup("save")
              setEditingTrade(null)
              return
            }
            void loadBacktests({ force: true })
            setEditingTrade(null)
          }}
        />
      ) : null}

      <PerformanceShareModal
        open={showPerformanceShare}
        onClose={() => setShowPerformanceShare(false)}
        tradePool={filteredTrades as any[]}
        subtitle="Backtest Lab · current filters"
        profile={shareProfile}
        initialCustomRangeStart={normalizeBacktestLabFilterDate(filters.dateStart)}
        initialCustomRangeEnd={normalizeBacktestLabFilterDate(filters.dateEnd)}
      />
      <ConfirmModal {...confirmModalProps} />
    </>
  )
}
