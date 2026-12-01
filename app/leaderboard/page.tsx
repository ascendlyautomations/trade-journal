"use client"

import "./leaderboardV2Canvas.css"
import LeaderboardV2PersonalSummary from "@/app/components/leaderboard/LeaderboardV2PersonalSummary"
import LeaderboardV2Podium from "@/app/components/leaderboard/LeaderboardV2Podium"
import LeaderboardV2RankingsTable from "@/app/components/leaderboard/LeaderboardV2RankingsTable"
import LeaderboardV2Toolbar from "@/app/components/leaderboard/LeaderboardV2Toolbar"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { supabase } from "../../lib/supabaseClient"
import { fetchLeaderboardPayload } from "../../lib/leaderboardFetch"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { getDemoLeaderboardTrades } from "@/lib/demo/demoLeaderboard"
import { getDemoProfileById } from "@/lib/demo/demoProfile"
import { useUserProfile } from "@/lib/UserProfileProvider"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
} from "recharts"
import {
  getDefaultLeaderboardCustomRange,
  type LeaderboardAccountTypeFilter,
  type LeaderboardChartRow,
  type LeaderboardView,
} from "../../lib/leaderboardChart"
import {
  formatLeaderboardChartTooltipMetric,
  leaderboardChartPlotRows,
  type LeaderboardChartTooltipMetricKey,
} from "@/lib/leaderboardChartPlot"
import {
  buildLeaderboardChartDataWithFallback,
  leaderboardTimeframeFallbackMessage,
} from "../../lib/leaderboardTimeframeFallback"
import { formatPnlCurrency } from "../../lib/formatMoney"
import EmptyState from "../components/ui/EmptyState"
import { SkeletonLeaderboardPage } from "../components/ui/skeletons"
import NativeIosPullToRefresh from "@/app/components/NativeIosPullToRefresh"
import MobileWebLeaderboardSurface from "@/app/components/mobile/leaderboard/MobileWebLeaderboardSurface"
import MobileWebLeaderboardFilters from "@/app/components/mobile/leaderboard/MobileWebLeaderboardFilters"
import { MOBILE_WEB_NEUTRAL_PAGE_BG } from "@/lib/mobileWebPageSurface"
import { chartAxisTick, chartCartesianGridProps } from "@/lib/chartTheme"
import {
  readLeaderboardAggregate,
  writeLeaderboardAggregate,
} from "@/lib/leaderboardSessionCache"
import {
  leaderboardAggregateCacheKey,
  normalizeLeaderboardPayload,
  type LeaderboardPayload,
} from "@/lib/leaderboardAggregate"
import {
  bootstrapRowsToProfiles,
  fetchLeaderboardBootstrapPage,
  leaderboardChartEligible,
  LEADERBOARD_BOOTSTRAP_TIMEFRAME_OPTIONS,
  leaderboardTimeframeSelectValue,
  legacyViewForRpcChartTimeframe,
  newYorkTodayYmd,
  type LeaderboardBootstrapAudience,
  type LeaderboardBootstrapCategory,
  type LeaderboardBootstrapRow,
  type LeaderboardPageTimeframe,
  usesLeaderboardBootstrapRankings,
} from "@/lib/leaderboardBootstrap"
import {
  leaderboardCategoryLabel,
  leaderboardListRowsAfterPodium,
  leaderboardPinnedViewerRow,
  leaderboardPodiumRows,
  leaderboardTableRowsFromBootstrap,
  leaderboardTableRowsFromLegacy,
  leaderboardViewerRow,
} from "@/lib/leaderboardPresentation"

type LeaderboardProfile = {
  id: string
  username: string | null
  name: string | null
  avatar_url: string | null
}

const LEADERBOARD_EMPTY_DESCRIPTION =
  "There isn't enough leaderboard data for the selected timeframe."

const LEADERBOARD_EMPTY_HINT = "Try another timeframe or account filter."

const EMPTY_RANKED_TRADERS: LeaderboardPayload["rankedTraders"] = []

const LEADERBOARD_CHART_STROKE = {
  average: "#3b82f6",
  best: "#22c55e",
  worst: "#ef4444",
  you: "var(--tt-leaderboard-you-line, #ffffff)",
} as const

const LEADERBOARD_CHART_SERIES: {
  dataKey: keyof Pick<LeaderboardChartRow, "average" | "best" | "worst" | "you">
  name: string
  stroke: string
}[] = [
  { dataKey: "average", name: "Average", stroke: LEADERBOARD_CHART_STROKE.average },
  { dataKey: "best", name: "Best", stroke: LEADERBOARD_CHART_STROKE.best },
  { dataKey: "worst", name: "Worst", stroke: LEADERBOARD_CHART_STROKE.worst },
  { dataKey: "you", name: "You", stroke: LEADERBOARD_CHART_STROKE.you },
]

function leaderboardEmptyDescription(): string {
  return `${LEADERBOARD_EMPTY_DESCRIPTION} ${LEADERBOARD_EMPTY_HINT}`
}

type TooltipPayload = {
  name?: string
  value?: number
  dataKey?: string | number
  color?: string
  payload?: LeaderboardChartRow
}

function LeaderboardChartLegend({ showYou }: { showYou: boolean }) {
  const items = LEADERBOARD_CHART_SERIES.filter(
    (series) => showYou || series.dataKey !== "you"
  )
  return (
    <ul className="tt-leaderboard-chart-legend tt-leaderboard-v2-chart-legend flex flex-wrap justify-center gap-x-4 gap-y-1 pt-2">
      {items.map((series) => (
        <li
          key={series.dataKey}
          className="flex items-center gap-1.5 text-xs text-gray-300"
        >
          <span
            className="inline-block h-0.5 w-5 shrink-0 rounded-full"
            style={{ backgroundColor: series.stroke }}
            aria-hidden
          />
          {series.name}
        </li>
      ))}
      <li className="w-full basis-full text-center text-[11px] leading-snug text-gray-500">
        Days with 1 contributor: Best (green) only
      </li>
    </ul>
  )
}

function LeaderboardTooltip({
  active,
  payload,
  label,
  showYou,
}: {
  active?: boolean
  payload?: TooltipPayload[]
  label?: string
  showYou: boolean
}) {
  if (!active || !payload?.length) return null

  const row = payload[0]?.payload
  if (!row) return null

  const contributorCount = row.contributorCount ?? 0
  const seriesItems = LEADERBOARD_CHART_SERIES.filter(
    (series) => showYou || series.dataKey !== "you"
  )

  return (
    <div className="tt-leaderboard-chart-tooltip rounded border border-white/10 bg-[#0f172a] px-3 py-2 text-sm text-white shadow-lg">
      {label != null ? (
        <p className="tt-leaderboard-chart-tooltip-label mb-1 border-b border-white/10 pb-1 text-gray-300">
          {label}
        </p>
      ) : null}
      <p className="tt-leaderboard-chart-tooltip-meta mb-1 text-gray-400">
        Contributors: {contributorCount.toLocaleString()}
      </p>
      {seriesItems.map((series) => (
        <p
          key={series.dataKey}
          className="font-medium"
          style={{ color: series.stroke }}
        >
          {series.name}:{" "}
          {formatLeaderboardChartTooltipMetric(
            series.dataKey as LeaderboardChartTooltipMetricKey,
            row[series.dataKey],
            contributorCount
          )}
        </p>
      ))}
    </div>
  )
}

export default function Leaderboard() {
  const { user } = useUserProfile()
  const [payload, setPayload] = useState<LeaderboardPayload | null>(null)
  const [tradesLoading, setTradesLoading] = useState(true)
  const [leaderboardLoadError, setLeaderboardLoadError] = useState<string | null>(
    null
  )
  const [pageTimeframe, setPageTimeframe] = useState<LeaderboardPageTimeframe>({
    kind: "rpc",
    value: "month",
  })
  const [category, setCategory] = useState<LeaderboardBootstrapCategory>("pnl")
  const [audience, setAudience] = useState<LeaderboardBootstrapAudience>("all")
  const [bootstrapRows, setBootstrapRows] = useState<LeaderboardBootstrapRow[]>(
    []
  )
  const [bootstrapNextCursor, setBootstrapNextCursor] = useState<string | null>(
    null
  )
  const [bootstrapLoadingMore, setBootstrapLoadingMore] = useState(false)
  const [accountTypeFilter, setAccountTypeFilter] =
    useState<LeaderboardAccountTypeFilter>("all")
  const defaultCustomRange = useMemo(() => getDefaultLeaderboardCustomRange(), [])
  const [customRangeStart, setCustomRangeStart] = useState(
    defaultCustomRange.startDate
  )
  const [customRangeEnd, setCustomRangeEnd] = useState(defaultCustomRange.endDate)
  const [profilesById, setProfilesById] = useState<
    Record<string, LeaderboardProfile>
  >({})
  const userId = user?.id ?? null
  const loadGenerationRef = useRef(0)
  const usesRpcRankings = usesLeaderboardBootstrapRankings(
    pageTimeframe,
    accountTypeFilter
  )
  const usesRpcRankingsEffective = usesRpcRankings && !isDemoModeActive()
  const chartSidecarEligible = leaderboardChartEligible(
    category,
    audience,
    accountTypeFilter,
    pageTimeframe
  )

  const legacyQueryView = useMemo((): LeaderboardView => {
    if (pageTimeframe.kind === "legacy") return pageTimeframe.value
    return legacyViewForRpcChartTimeframe(pageTimeframe.value)
  }, [pageTimeframe])

  const legacyCustomStart = useMemo(() => {
    if (pageTimeframe.kind === "rpc" && pageTimeframe.value === "today") {
      return newYorkTodayYmd()
    }
    return customRangeStart
  }, [customRangeStart, pageTimeframe])

  const legacyCustomEnd = useMemo(() => {
    if (pageTimeframe.kind === "rpc" && pageTimeframe.value === "today") {
      return newYorkTodayYmd()
    }
    return customRangeEnd
  }, [customRangeEnd, pageTimeframe])

  const loadLegacyPayload = useCallback(async () => {
    const queryKey = leaderboardAggregateCacheKey({
      view: legacyQueryView,
      accountType: accountTypeFilter,
      nowIso: new Date().toISOString(),
      customStartYmd: legacyCustomStart,
      customEndYmd: legacyCustomEnd,
      viewerId: userId,
    })
    const cached = normalizeLeaderboardPayload(readLeaderboardAggregate(queryKey))
    if (cached) {
      setPayload(cached)
    }

    const next = await fetchLeaderboardPayload({
      view: legacyQueryView,
      accountType: accountTypeFilter,
      nowIso: new Date().toISOString(),
      customStartYmd: legacyCustomStart,
      customEndYmd: legacyCustomEnd,
      viewerId: userId,
    })
    setPayload(next)
    writeLeaderboardAggregate(queryKey, next)
    return next
  }, [
    accountTypeFilter,
    legacyCustomEnd,
    legacyCustomStart,
    legacyQueryView,
    userId,
  ])

  const loadData = useCallback(async () => {
    const generation = ++loadGenerationRef.current
    const isStale = () => generation !== loadGenerationRef.current

    if (isDemoModeActive()) {
      setTradesLoading(false)
      setLeaderboardLoadError(null)
      setBootstrapRows([])
      setBootstrapNextCursor(null)
      return
    }

    setLeaderboardLoadError(null)
    setTradesLoading(true)

    try {
      if (usesRpcRankings) {
        if (
          (audience === "friends" || audience === "following") &&
          !userId
        ) {
          if (isStale()) return
          setBootstrapRows([])
          setBootstrapNextCursor(null)
          setPayload(null)
          return
        }

        if (pageTimeframe.kind !== "rpc") return
        const bootstrapPromise = fetchLeaderboardBootstrapPage({
          timeframe: pageTimeframe.value,
          category,
          audience,
        })
        const legacyPromise = chartSidecarEligible
          ? loadLegacyPayload()
          : Promise.resolve(null)

        const [bootstrap, legacyPayload] = await Promise.all([
          bootstrapPromise,
          legacyPromise,
        ])
        if (isStale()) return
        setBootstrapRows(bootstrap.rows)
        setBootstrapNextCursor(bootstrap.nextCursor)
        setProfilesById((prev) => ({
          ...prev,
          ...bootstrapRowsToProfiles(bootstrap.rows),
        }))
        if (!legacyPayload && !chartSidecarEligible) {
          setPayload(null)
        }
      } else {
        await loadLegacyPayload()
        if (isStale()) return
        setBootstrapRows([])
        setBootstrapNextCursor(null)
      }
    } catch (error) {
      if (isStale()) return
      console.error("[leaderboard] loadData error:", error)
      if (usesRpcRankings) {
        setBootstrapRows([])
        setBootstrapNextCursor(null)
      } else {
        setPayload(null)
      }
      setLeaderboardLoadError(
        error instanceof Error
          ? error.message
          : "Couldn't load leaderboard data. Please try again."
      )
    } finally {
      if (!isStale()) {
        setTradesLoading(false)
      }
    }
  }, [
    audience,
    category,
    chartSidecarEligible,
    loadLegacyPayload,
    pageTimeframe,
    userId,
    usesRpcRankings,
  ])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const loadMoreBootstrap = useCallback(async () => {
    if (
      !usesRpcRankings ||
      !bootstrapNextCursor ||
      bootstrapLoadingMore ||
      pageTimeframe.kind !== "rpc"
    ) {
      return
    }
    setBootstrapLoadingMore(true)
    try {
      const page = await fetchLeaderboardBootstrapPage({
        timeframe: pageTimeframe.value,
        category,
        audience,
        cursor: bootstrapNextCursor,
      })
      setBootstrapRows((prev) => [...prev, ...page.rows])
      setBootstrapNextCursor(page.nextCursor)
      setProfilesById((prev) => ({
        ...prev,
        ...bootstrapRowsToProfiles(page.rows),
      }))
    } catch (error) {
      console.error("[leaderboard] loadMore error:", error)
    } finally {
      setBootstrapLoadingMore(false)
    }
  }, [
    audience,
    bootstrapLoadingMore,
    bootstrapNextCursor,
    category,
    pageTimeframe,
    usesRpcRankings,
  ])

  const customRange = useMemo(
    () =>
      pageTimeframe.kind === "legacy" && pageTimeframe.value === "Custom"
        ? { startDate: customRangeStart, endDate: customRangeEnd }
        : undefined,
    [pageTimeframe, customRangeStart, customRangeEnd]
  )

  const customRangeInvalid = useMemo(() => {
    if (pageTimeframe.kind !== "legacy" || pageTimeframe.value !== "Custom") {
      return false
    }
    if (!customRangeStart.trim() || !customRangeEnd.trim()) return false
    return customRangeStart > customRangeEnd
  }, [pageTimeframe, customRangeStart, customRangeEnd])

  const demoPayload = useMemo(() => {
    if (!isDemoModeActive()) return null
    return buildLeaderboardChartDataWithFallback(
      getDemoLeaderboardTrades(),
      legacyQueryView,
      userId,
      customRange,
      accountTypeFilter
    )
  }, [accountTypeFilter, customRange, legacyQueryView, userId])

  const activePayload = demoPayload
    ? {
        ...demoPayload,
        profiles: {} as LeaderboardPayload["profiles"],
      }
    : payload

  const chartData = activePayload?.chartData ?? []
  const chartPlotData = useMemo(
    () => leaderboardChartPlotRows(chartData),
    [chartData]
  )
  const rankedTraders = useMemo(
    () => activePayload?.rankedTraders ?? EMPTY_RANKED_TRADERS,
    [activePayload?.rankedTraders]
  )
  const yourRank = activePayload?.yourRank ?? null
  const hasLegacyData = activePayload?.hasData ?? false
  const effectiveLegacyView = activePayload?.effectiveView ?? legacyQueryView

  const timeframeFallbackMessage = useMemo(() => {
    if (usesRpcRankings) return null
    return leaderboardTimeframeFallbackMessage(
      legacyQueryView,
      effectiveLegacyView
    )
  }, [effectiveLegacyView, legacyQueryView, usesRpcRankings])

  const tableRows = useMemo(() => {
    if (usesRpcRankingsEffective) {
      return leaderboardTableRowsFromBootstrap(bootstrapRows, category)
    }
    return leaderboardTableRowsFromLegacy(rankedTraders)
  }, [bootstrapRows, category, rankedTraders, usesRpcRankingsEffective])

  const podiumRows = useMemo(
    () => leaderboardPodiumRows(tableRows),
    [tableRows]
  )

  const listRows = useMemo(
    () => leaderboardListRowsAfterPodium(tableRows),
    [tableRows]
  )

  const viewerRow = useMemo(
    () => leaderboardViewerRow(tableRows, userId),
    [tableRows, userId]
  )

  const pinnedViewerRow = useMemo(
    () => leaderboardPinnedViewerRow(tableRows, userId),
    [tableRows, userId]
  )

  const rankedTraderIds = useMemo(
    () => tableRows.map((row) => row.userId),
    [tableRows]
  )

  const timeframeLabel = useMemo(() => {
    const match = LEADERBOARD_BOOTSTRAP_TIMEFRAME_OPTIONS.find(
      (option) =>
        leaderboardTimeframeSelectValue(option.timeframe) ===
        leaderboardTimeframeSelectValue(pageTimeframe)
    )
    if (match) return match.label
    return effectiveLegacyView
  }, [effectiveLegacyView, pageTimeframe])

  const hasRankedRows = usesRpcRankingsEffective
    ? bootstrapRows.length > 0
    : hasLegacyData && rankedTraders.length > 0

  const rankedTraderIdsKey = useMemo(
    () => rankedTraderIds.join("\0"),
    [rankedTraderIds]
  )

  useEffect(() => {
    if (
      !isDemoModeActive() &&
      payload?.profiles &&
      Object.keys(payload.profiles).length > 0
    ) {
      setProfilesById((prev) =>
        prev === payload.profiles ? prev : payload.profiles
      )
      return
    }

    if (rankedTraderIds.length === 0) {
      setProfilesById((prev) =>
        Object.keys(prev).length === 0 ? prev : {}
      )
      return
    }

    let cancelled = false

    async function fetchProfiles() {
      if (isDemoModeActive()) {
        const map: Record<string, LeaderboardProfile> = {}
        for (const id of rankedTraderIds) {
          const profile = getDemoProfileById(id)
          if (profile) {
            map[id] = {
              id: profile.id,
              username: profile.username,
              name: profile.name,
              avatar_url: profile.avatar_url,
            }
          }
        }
        if (!cancelled) setProfilesById(map)
        return
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, name, avatar_url")
        .in("id", rankedTraderIds)

      if (cancelled) return

      if (error) {
        console.error("[leaderboard] profile fetch error:", error)
        setProfilesById((prev) =>
          Object.keys(prev).length === 0 ? prev : {}
        )
        return
      }

      const map: Record<string, LeaderboardProfile> = {}
      for (const row of data || []) {
        map[String(row.id)] = row as LeaderboardProfile
      }
      setProfilesById(map)
    }

    void fetchProfiles()

    return () => {
      cancelled = true
    }
  }, [payload, rankedTraderIdsKey])

  const yAxisTickFormatter = useCallback((v: number) => {
    return formatPnlCurrency(Number(v), {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  }, [])

  const showChart =
    chartSidecarEligible &&
    !tradesLoading &&
    !customRangeInvalid &&
    hasLegacyData &&
    chartData.length > 0

  const showLeaderboardContent =
    !tradesLoading && !customRangeInvalid && hasRankedRows

  const displayCategory: LeaderboardBootstrapCategory = usesRpcRankingsEffective
    ? category
    : "pnl"

  const needsSignInForAudience =
    usesRpcRankingsEffective &&
    (audience === "friends" || audience === "following") &&
    !userId

  const rankingsModeLabel = usesRpcRankingsEffective
    ? "Community rankings (all accounts)"
    : "Legacy window rankings (P&L, account/timeframe filters)"

  const viewerProfile = userId ? profilesById[userId] : undefined

  if (tradesLoading) {
    return (
      <div
        data-tt-leaderboard-v2
        className={`tt-leaderboard-v2-page min-h-screen w-full px-3 py-4 md:px-6 md:py-6 ${MOBILE_WEB_NEUTRAL_PAGE_BG}`}
      >
        <div className="tt-leaderboard-v2-inner">
          <SkeletonLeaderboardPage />
        </div>
      </div>
    )
  }

  return (
    <NativeIosPullToRefresh
      onRefresh={async () => {
        await loadData()
      }}
    >
      <div
        data-tt-leaderboard-v2
        data-tt-native-surface="leaderboard"
        className={`tt-leaderboard-v2-page min-h-screen w-full px-3 py-4 md:px-6 md:py-6 ${MOBILE_WEB_NEUTRAL_PAGE_BG}`}
      >
        <div className="tt-leaderboard-v2-inner tt-leaderboard-v2-stack">
          <div className="max-md:hidden">
            <h1 className="tt-leaderboard-v2-page-title">Leaderboard</h1>
          </div>

          <div className="max-md:hidden">
            <LeaderboardV2Toolbar
              pageTimeframe={pageTimeframe}
              onPageTimeframeChange={setPageTimeframe}
              category={category}
              onCategoryChange={setCategory}
              audience={audience}
              onAudienceChange={setAudience}
              accountTypeFilter={accountTypeFilter}
              onAccountTypeFilterChange={setAccountTypeFilter}
              usesRpcRankings={usesRpcRankings}
              customRangeStart={customRangeStart}
              customRangeEnd={customRangeEnd}
              onCustomRangeStartChange={setCustomRangeStart}
              onCustomRangeEndChange={setCustomRangeEnd}
            />
          </div>

          <div className="md:hidden">
            <MobileWebLeaderboardFilters
              audience={audience}
              onAudienceChange={setAudience}
              pageTimeframe={pageTimeframe}
              onPageTimeframeChange={setPageTimeframe}
              category={category}
              onCategoryChange={setCategory}
              accountTypeFilter={accountTypeFilter}
              onAccountTypeFilterChange={setAccountTypeFilter}
              usesRpcRankings={usesRpcRankings}
            />
          </div>

          {!usesRpcRankings ? (
            <p className="tt-leaderboard-v2-legacy-note">{rankingsModeLabel}</p>
          ) : null}

          {customRangeInvalid ? (
            <p className="tt-leaderboard-v2-fallback">
              Start date must be on or before end date.
            </p>
          ) : null}

          {timeframeFallbackMessage && !tradesLoading && !leaderboardLoadError ? (
            <p className="tt-leaderboard-v2-fallback">{timeframeFallbackMessage}</p>
          ) : null}

          {!needsSignInForAudience && showLeaderboardContent ? (
            <LeaderboardV2PersonalSummary
              viewerRow={viewerRow}
              pinnedViewerRow={pinnedViewerRow}
              legacyYourRank={yourRank}
              usesRpcRankings={usesRpcRankingsEffective}
              userId={userId}
              profileUsername={viewerProfile?.username}
            />
          ) : null}

          {chartSidecarEligible ? (
          <div className="tt-leaderboard-v2-panel hidden md:block">
            <h2 className="tt-leaderboard-v2-section-title">
              Community performance
            </h2>
            <p className="tt-leaderboard-v2-section-sub mb-3">
              Daily P&amp;L comparison (PnL · All audience · All accounts).
            </p>

            {customRangeInvalid ? (
              <EmptyState
                title="Invalid Date Range"
                description="Start date must be on or before end date. Adjust the range to view performance data."
                className="border-0 bg-transparent py-10"
              />
            ) : !showChart ? (
              <EmptyState
                title="No Performance Data Available"
                description={leaderboardEmptyDescription()}
                className="border-0 bg-transparent py-10"
              />
            ) : (
              <div className="tt-leaderboard-chart min-w-0">
                <ResponsiveContainer width="100%" height={320}>
                  <LineChart data={chartPlotData}>
                    <CartesianGrid strokeDasharray="3 3" {...chartCartesianGridProps} />
                    <XAxis dataKey="label" {...chartAxisTick(12)} />
                    <YAxis
                      {...chartAxisTick(12)}
                      tickFormatter={yAxisTickFormatter}
                      width={72}
                    />
                    <Tooltip
                      content={(props) => (
                        <LeaderboardTooltip
                          active={props.active}
                          payload={
                            Array.isArray(props.payload)
                              ? (props.payload as TooltipPayload[])
                              : undefined
                          }
                          label={
                            typeof props.label === "string"
                              ? props.label
                              : undefined
                          }
                          showYou={Boolean(userId)}
                        />
                      )}
                    />
                    <Legend content={<LeaderboardChartLegend showYou={Boolean(userId)} />} />

                    <Line
                      type="monotone"
                      name="Best"
                      dataKey="bestPlot"
                      stroke={LEADERBOARD_CHART_STROKE.best}
                      dot={false}
                      connectNulls={false}
                      activeDot={{ r: 4, stroke: LEADERBOARD_CHART_STROKE.best, fill: LEADERBOARD_CHART_STROKE.best }}
                    />
                    <Line
                      type="monotone"
                      name="Worst"
                      dataKey="worstPlot"
                      stroke={LEADERBOARD_CHART_STROKE.worst}
                      dot={false}
                      connectNulls={false}
                      activeDot={{ r: 4, stroke: LEADERBOARD_CHART_STROKE.worst, fill: LEADERBOARD_CHART_STROKE.worst }}
                    />
                    <Line
                      type="monotone"
                      name="Average"
                      dataKey="averagePlot"
                      stroke={LEADERBOARD_CHART_STROKE.average}
                      dot={false}
                      connectNulls={false}
                      activeDot={{ r: 4, stroke: LEADERBOARD_CHART_STROKE.average, fill: LEADERBOARD_CHART_STROKE.average }}
                    />
                    {userId ? (
                      <Line
                        type="monotone"
                        name="You"
                        dataKey="youPlot"
                        stroke={LEADERBOARD_CHART_STROKE.you}
                        strokeWidth={3}
                        dot={false}
                        connectNulls={false}
                        activeDot={{
                          r: 4,
                          stroke: LEADERBOARD_CHART_STROKE.you,
                          fill: LEADERBOARD_CHART_STROKE.you,
                        }}
                      />
                    ) : null}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
          ) : null}

          <div className="tt-leaderboard-v2-panel max-md:border-0 max-md:bg-transparent max-md:p-0">
            <div className="mb-2 max-md:hidden">
              <h2 className="tt-leaderboard-v2-section-title">
                Top Traders — {leaderboardCategoryLabel(displayCategory)}
              </h2>
              <p className="tt-leaderboard-v2-section-sub">
                {timeframeLabel}
                {usesRpcRankingsEffective
                  ? ` · ${audience === "all" ? "All traders" : audience === "friends" ? "Friends" : "Following"}`
                  : ` · ${effectiveLegacyView} legacy`}
              </p>
            </div>

            {needsSignInForAudience ? (
              <EmptyState
                title="Sign In Required"
                description="Friends and Following rankings require a signed-in account."
                className="border-0 bg-transparent py-6"
              />
            ) : !showLeaderboardContent ? (
              <EmptyState
                title={
                  leaderboardLoadError
                    ? "Couldn't Load Leaderboard"
                    : customRangeInvalid
                      ? "Invalid Date Range"
                      : "No Traders Ranked"
                }
                description={
                  leaderboardLoadError
                    ? leaderboardLoadError
                    : customRangeInvalid
                      ? "Start date must be on or before end date. Adjust the range to view leaderboard data."
                      : leaderboardEmptyDescription()
                }
                className="border-0 bg-transparent py-6"
                action={
                  leaderboardLoadError ? (
                    <button
                      type="button"
                      onClick={() => void loadData()}
                      className="tt-leaderboard-v2-primary-btn"
                    >
                      Retry
                    </button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <div className="max-md:hidden">
                  <LeaderboardV2Podium
                    podiumRows={podiumRows}
                    profilesById={profilesById}
                    currentUserId={userId}
                    category={displayCategory}
                  />
                </div>
                <div className="hidden overflow-x-auto md:block min-w-0">
                  <LeaderboardV2RankingsTable
                    rows={listRows}
                    profilesById={profilesById}
                    currentUserId={userId}
                    category={displayCategory}
                  />
                </div>
                <div className="md:hidden">
                  <MobileWebLeaderboardSurface
                    rows={tableRows}
                    profilesById={profilesById}
                    currentUserId={userId}
                    categoryLabel={`Top Traders — ${leaderboardCategoryLabel(displayCategory)}`}
                    onLoadMore={() => void loadMoreBootstrap()}
                    loadingMore={bootstrapLoadingMore}
                    showLoadMore={Boolean(
                      usesRpcRankingsEffective && bootstrapNextCursor
                    )}
                  />
                </div>
                {usesRpcRankingsEffective && bootstrapNextCursor ? (
                  <div className="mt-3 hidden justify-center md:flex">
                    <button
                      type="button"
                      disabled={bootstrapLoadingMore}
                      onClick={() => void loadMoreBootstrap()}
                      className="tt-leaderboard-v2-secondary-btn disabled:opacity-60"
                    >
                      {bootstrapLoadingMore ? "Loading…" : "Load more"}
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </div>
    </NativeIosPullToRefresh>
  )
}
