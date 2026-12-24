"use client"
import "./calendarV2Canvas.css"
import "./calendarMobileWeb.css"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { SkeletonCalendarPage } from "../components/ui/skeletons"
import TradesPageTradeCard from "../components/TradesPageTradeCard"
import TradesPageOverlays from "../components/TradesPageOverlays"
import ReelViewer from "../components/profile/ReelViewer"
import { fetchReelsByTradeIds, type ReelRow } from "@/lib/reels"
import {
  getTradingDayKey,
  resolveTradingTimeSourceForKey,
  toDateKey,
} from "@/lib/formatDate"
import { formatDecimal, formatRR } from "@/lib/formatDisplay"
import { averageRrFromTrades } from "@/lib/tradeRr"
import { resolveTradePoints } from "@/lib/resolveTradePoints"
import { useEffect, useMemo, useState, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "../../lib/supabaseClient"
import NativeIosPullToRefresh from "@/app/components/NativeIosPullToRefresh"
import { deleteUserTrade } from "@/lib/deleteTrade"
import {
  buildAccountFilterOptionsFromRows,
  formatTradeAccountNameSizeLine,
} from "@/lib/tradeAccountDisplay"
import {
  isValidAccountFilterValue,
  resolveCopyGroupAccountIdsForFilter,
  resolveCopyTradingAllAccountIds,
  shouldFetchCopyTradingGroupsForFilter,
} from "@/lib/tradeAccountSelection"
import { useCopyTradingGroups } from "@/lib/useCopyTradingGroups"
import { consumeDashboardDestinationAccountFilterSeed } from "@/lib/dashboardDestinationAccountFilterSeed"
import {
  buildCalendarDailyDataForMonth,
  collectCalendarTradesForYear,
  prepareTradesForCalendarAggregation,
  type CalendarDayCellSummary,
} from "@/lib/calendarTradeAggregation"
import {
  formatSignedPnlDisplay,
  formatSignedTradeCardPnl,
} from "@/lib/formatDisplay"
import CalendarV2Toolbar from "@/app/components/calendar/CalendarV2Toolbar"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import { cn } from "@/app/components/ui/cn"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import { ConfirmModal, useDeleteTradeConfirmation } from "../components/ui"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { useProGate } from "@/lib/useProGate"
import { useCachedAccounts, useCachedTrades } from "@/lib/useAppDataCache"
import { ensureRichTradeRowsByIds, getCachedTrades } from "@/lib/appDataCache"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import { tradeAnalysisHref } from "@/lib/tradeAnalysisNavigation"
import CalendarMonthlyStats from "@/app/components/CalendarMonthlyStats"
import { computePeriodTradeStats } from "@/lib/periodTradeStats"
import PlatformCalendarHeader from "@/app/components/platform/PlatformCalendarHeader"
import MobileWebCalendarMonthSummary from "@/app/components/mobile/calendar/MobileWebCalendarMonthSummary"
import MobileWebCalendarSelectedDayPanel from "@/app/components/mobile/calendar/MobileWebCalendarSelectedDayPanel"
import CalendarV2YearView from "@/app/components/calendar/CalendarV2YearView"
import { buildMobileWebCalendarYearOverview } from "@/lib/mobileWebCalendarYear"
import { tradeVisibleInCalendarFilters } from "@/lib/calendarTradeVisibility"
import { calendarAnalyticsV2Eligible } from "@/lib/analytics/dashboardAnalyticsV3Eligibility"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import { useCalendarV2MonthData } from "@/lib/calendar/useCalendarV2MonthData"
import { useCalendarV2YearData } from "@/lib/calendar/useCalendarV2YearData"
import { analyticsCalendarDay } from "@/lib/analytics/analyticsCalendarDay"

export default function CalendarPage() {
  useScrollPageTopOnMount()
  const router = useRouter()
  const { user, profile: shareProfile, loading: profileLoading } = useUserProfile()
  const { verifiedTraxPro } = useProGate(shareProfile)
  const isPro = verifiedTraxPro
  const [accountFilter, setAccountFilter] = useState("all")
  const [selectedMode, setSelectedMode] = useState("all")
  const calendarV2Eligible =
    calendarAnalyticsV2Eligible({
      userId: user?.id,
      accountFilter,
      isDemo: isDemoModeActive(),
    }) && isBackendV2Enabled("calendarAnalyticsV2")
  const { trades, loading: tradesLoading, refresh: refreshTrades } = useCachedTrades(
    user?.id,
    { analyticsHistory: !calendarV2Eligible }
  )
  const {
    accounts: accountRows,
    loading: accountsLoading,
    refresh: refreshAccounts,
  } = useCachedAccounts(user?.id)
  const tradesLoaded =
    !profileLoading &&
    !(tradesLoading && trades.length === 0 && getCachedTrades(user?.id) == null) &&
    !(accountsLoading && accountRows.length === 0)
  const [currentDate, setCurrentDate] = useState(new Date())
  const [calendarScope, setCalendarScope] = useState<"month" | "year">("month")
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [selectedTrades, setSelectedTrades] = useState<any[]>([])
  const [tradeReelsByTradeId, setTradeReelsByTradeId] = useState<
    Record<string, ReelRow>
  >({})
  const [selectedReplay, setSelectedReplay] = useState<ReelRow | null>(null)
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [editingTrade, setEditingTrade] = useState<any | null>(null)
  const [sendTradeId, setSendTradeId] = useState<string | null>(null)
  const [copyGroupsRequested, setCopyGroupsRequested] = useState(false)
  const dashboardAccountSeedApplied = useRef(false)

  const { copyGroups } = useCopyTradingGroups(
    user?.id,
    shouldFetchCopyTradingGroupsForFilter(copyGroupsRequested, accountFilter)
  )

  const accountById = useMemo(() => {
    const m: Record<string, any> = {}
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

  useEffect(() => {
    if (selectedTrades.length === 0) {
      setTradeReelsByTradeId({})
      return
    }

    let cancelled = false
    const tradeIds = selectedTrades
      .map((trade) => String(trade.id))
      .filter((id) => id.trim() !== "")

    void fetchReelsByTradeIds(supabase, user?.id ?? "", tradeIds).then((map) => {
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
  }, [selectedTrades, user?.id])

  const journalEnrichKey = useRef("")

  useEffect(() => {
    if (!selectedDate || !user?.id) return
    const missingIds = selectedTrades
      .filter((trade) => !("notes" in trade) && !("image_url" in trade))
      .map((trade) => String(trade.id))
      .filter((id) => id.trim() !== "")
    if (missingIds.length === 0) return
    const key = `${selectedDate}:${[...missingIds].sort().join(",")}`
    if (journalEnrichKey.current === key) return
    journalEnrichKey.current = key
    void ensureRichTradeRowsByIds(supabase, user.id, missingIds)
  }, [selectedDate, selectedTrades, user?.id])

  const copyGroupAccountIds = useMemo(
    () => resolveCopyGroupAccountIdsForFilter(accountFilter, copyGroups),
    [accountFilter, copyGroups]
  )

  const copyTradingAllAccountIds = useMemo(
    () => resolveCopyTradingAllAccountIds(copyGroups),
    [copyGroups]
  )

  const calendarScopeInput = useMemo(
    () => ({
      accountFilter,
      selectedMode,
      accountById,
      copyGroupAccountIds,
      copyTradingAllAccountIds,
    }),
    [
      accountFilter,
      selectedMode,
      accountById,
      copyGroupAccountIds,
      copyTradingAllAccountIds,
    ]
  )

  function calendarTradeVisible(trade: {
    account_id?: string | null
    mode?: string | null
    account_type?: string | null
  }) {
    const id = String(trade.account_id ?? "").trim()
    return tradeVisibleInCalendarFilters(trade, {
      accountFilter,
      accountRow: id ? accountById[id] : null,
      selectedMode,
      copyGroupAccountIds,
      copyTradingAllAccountIds,
    })
  }

  useEffect(() => {
    if (dashboardAccountSeedApplied.current) return
    dashboardAccountSeedApplied.current = true
    const seed = consumeDashboardDestinationAccountFilterSeed()
    if (!seed?.accountFilter) return
    setAccountFilter(seed.accountFilter)
  }, [])

  async function handleTradeFormSaved() {
    if (selectedDate) {
      const list = trades.filter((trade) => {
        if (!calendarTradeVisible(trade)) return false
        const resolved = resolveTradingTimeSourceForKey(trade)
        if (!resolved) return false
        return getTradingDayKey(resolved) === selectedDate
      })
      setSelectedTrades(list)
    }
    setEditingTrade(null)
  }

  const performDeleteTrade = useCallback(
    async (id: string) => {
      await deleteUserTrade(supabase, id, { userId: user?.id })
      setSelectedTrades((prev) => prev.filter((t) => String(t.id) !== id))
    },
    [user?.id]
  )

  const { requestDelete: handleDeleteTrade, confirmModalProps } =
    useDeleteTradeConfirmation(performDeleteTrade)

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

  const handleOpenTrade = useCallback(
    (trade: { id: string | number }) => {
      router.push(`/trade/${trade.id}`)
    },
    [router]
  )

  function formatPNL(value: number) {
    return formatSignedTradeCardPnl(value)
  }

  function safeTradeCount(value: unknown) {
    const n = typeof value === "string" ? parseFloat(value) : Number(value)
    if (!Number.isFinite(n)) return 0
    return Math.max(0, Math.round(n))
  }

  const accountFilterOptions = useMemo(
    () => buildAccountFilterOptionsFromRows(accountRows),
    [accountRows]
  )

  useEffect(() => {
    if (accountFilter === "all") return
    if (!isValidAccountFilterValue(accountFilter, accountFilterOptions, copyGroups)) {
      setAccountFilter("all")
    }
  }, [accountFilter, accountFilterOptions, copyGroups])

  const filteredTrades = useMemo(
    () => prepareTradesForCalendarAggregation(trades, calendarScopeInput),
    [trades, calendarScopeInput]
  )

  const tradingTodayKey = useMemo(
    () =>
      calendarV2Eligible
        ? analyticsCalendarDay({ createdAt: new Date() }) ?? getTradingDayKey(new Date())
        : getTradingDayKey(new Date()),
    [calendarV2Eligible]
  )

  useEffect(() => {
    if (!selectedDate) return
    const visible = trades.filter((trade) => calendarTradeVisible(trade))
    const list = visible.filter((trade) => {
      const resolved = resolveTradingTimeSourceForKey(trade)
      if (!resolved) return false
      return getTradingDayKey(resolved) === selectedDate
    })
    setSelectedTrades((prev) => {
      const prevById = new Map(prev.map((trade) => [String(trade.id), trade]))
      let changed = prev.length !== list.length
      const next = list.map((trade) => {
        const previous = prevById.get(String(trade.id))
        if (
          previous &&
          ("notes" in previous || "image_url" in previous) &&
          !("notes" in trade) &&
          !("image_url" in trade)
        ) {
          const merged = { ...previous, ...trade }
          const same =
            merged.pnl === previous.pnl &&
            merged.rr === previous.rr &&
            merged.entry_time === previous.entry_time &&
            merged.exit_time === previous.exit_time &&
            merged.created_at === previous.created_at
          if (!same) changed = true
          return same ? previous : merged
        }
        if (previous !== trade) changed = true
        return trade
      })
      return changed ? next : prev
    })
  }, [selectedDate, trades, accountFilter, selectedMode])

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()

  const {
    v2Active: calendarV2Active,
    v2Loading: calendarV2Loading,
    v2Error: calendarV2MonthError,
    dailyData: calendarV2DailyData,
    monthlyStats: calendarV2MonthlyStats,
    loadDayTrades,
  } = useCalendarV2MonthData({
    userId: user?.id,
    year,
    monthZeroBased: month,
    accountFilter,
    selectedMode,
    accountShowInDropdowns,
    copyGroups,
    enabled: calendarV2Eligible,
  })

  const {
    v2YearActive: calendarV2YearActive,
    v2YearLoading: calendarV2YearLoading,
    v2YearError: calendarV2YearError,
    yearOverview: calendarV2YearOverview,
    yearlyStats: calendarV2YearlyStats,
  } = useCalendarV2YearData({
    userId: user?.id,
    year,
    accountFilter,
    selectedMode,
    accountShowInDropdowns,
    copyGroups,
    enabled: calendarV2Eligible,
  })

  const firstDayOfMonth = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const legacyDailyData = useMemo(
    () => buildCalendarDailyDataForMonth(filteredTrades, year, month),
    [filteredTrades, year, month]
  )
  const dailyData =
    calendarV2Active && calendarV2DailyData
      ? calendarV2DailyData
      : legacyDailyData

  const monthTrades = useMemo(
  () => Object.values(dailyData).flatMap((d) => d.trades),
    [dailyData]
  )
  const monthDailyPnls = useMemo(
    () => Object.values(dailyData).map((d) => Number(d.pnl) || 0),
    [dailyData]
  )
  const legacyMonthlyStats = computePeriodTradeStats(monthTrades, {
    dailyPnls: monthDailyPnls,
  })
  const monthlyStats =
    calendarV2Eligible && calendarV2MonthlyStats != null
      ? calendarV2MonthlyStats
      : legacyMonthlyStats

  const yearTradeScope = useMemo(
    () => collectCalendarTradesForYear(filteredTrades, year),
    [filteredTrades, year]
  )
  const yearlyStats = useMemo(
    () =>
      computePeriodTradeStats(yearTradeScope.trades, {
        dailyPnls: yearTradeScope.dailyPnls,
      }),
    [yearTradeScope]
  )
  const scopePeriodStats =
    calendarScope === "year"
      ? calendarV2YearActive && calendarV2YearlyStats
        ? calendarV2YearlyStats
        : yearlyStats
      : monthlyStats

  const scopeStatsLoading =
    calendarScope === "year"
      ? calendarV2Eligible
        ? calendarV2YearLoading
        : !tradesLoaded
      : calendarV2Eligible
        ? calendarV2Loading
        : !tradesLoaded

  const scopeStatsError =
    calendarScope === "year"
      ? calendarV2Eligible
        ? calendarV2YearError
        : null
      : calendarV2Eligible
        ? calendarV2MonthError
        : null

  const calendarDays = []
  for (let i = 0; i < 42; i++) {
    const dayNumber = i - firstDayOfMonth + 1
    calendarDays.push(dayNumber > 0 && dayNumber <= daysInMonth ? dayNumber : null)
  }
  const weeks: Array<Array<number | null>> = []
  for (let i = 0; i < calendarDays.length; i += 7) {
    weeks.push(calendarDays.slice(i, i + 7))
  }

  const getWeekTotal = (weekDays: Array<number | null>) => {
    return weekDays.reduce<number>((total, day) => {
      if (!day) return total
      const dayData = dailyData[day]
      return total + (Number(dayData?.pnl) || 0)
    }, 0)
  }

  function changeMonth(offset: number) {
    const newDate = new Date(currentDate)
    newDate.setMonth(newDate.getMonth() + offset)
    setCurrentDate(newDate)
    setSelectedDate(null)
    setSelectedTrades([])
  }

  function changeYear(offset: number) {
    const newDate = new Date(currentDate)
    newDate.setFullYear(newDate.getFullYear() + offset)
    setCurrentDate(newDate)
    setSelectedDate(null)
    setSelectedTrades([])
  }

  function goToCurrentPeriod() {
    setCurrentDate(new Date())
    setSelectedDate(null)
    setSelectedTrades([])
  }

  const legacyYearOverview = useMemo(
    () => buildMobileWebCalendarYearOverview(filteredTrades, year),
    [filteredTrades, year]
  )
  const yearOverview =
    calendarV2YearActive && calendarV2YearOverview
      ? calendarV2YearOverview
      : legacyYearOverview

  const hasTradesOutsideCurrentMonthScope =
    trades.length > 0 ||
    filteredTrades.length > 0 ||
    yearTradeScope.trades.length > 0 ||
    yearOverview.tradeCount > 0

  function handleDaySelect(dayNum: number) {
    const key = toDateKey(year, month, dayNum)
    if (selectedDate === key) {
      setSelectedDate(null)
      setSelectedTrades([])
      return
    }
    setSelectedDate(key)
    if (calendarV2Active) {
      void loadDayTrades(key).then((list) => {
        setSelectedTrades(list)
      })
      return
    }
    const list = filteredTrades.filter((trade) => {
      const resolved = resolveTradingTimeSourceForKey(trade)
      if (!resolved) return false
      return getTradingDayKey(resolved) === key
    })
    setSelectedTrades(list)
  }

  const selectedDayStats = useMemo(() => {
    if (!selectedDate) return null
    const dayTrades = selectedTrades || []
    const totalTradesForDay = safeTradeCount(dayTrades.length)
    const totalPnlForDay = dayTrades.reduce(
      (sum: number, t: any) => sum + (Number(t.pnl) || 0),
      0
    )
    const winsForDay = dayTrades.filter((t: any) => (Number(t.pnl) || 0) > 0)
    const lossesForDay = dayTrades.filter((t: any) => (Number(t.pnl) || 0) < 0)
    const winRateForDay = totalTradesForDay
      ? (winsForDay.length / totalTradesForDay) * 100
      : 0
    const avgRRForDay = averageRrFromTrades(dayTrades)
    const bestTradeForDay = dayTrades.length
      ? Math.max(...dayTrades.map((t: any) => Number(t.pnl) || 0))
      : 0
    const worstTradeForDay = dayTrades.length
      ? Math.min(...dayTrades.map((t: any) => Number(t.pnl) || 0))
      : 0
    const avgWinForDay = winsForDay.length
      ? winsForDay.reduce((sum: number, t: any) => sum + (Number(t.pnl) || 0), 0) /
        winsForDay.length
      : 0
    const avgLossForDay = lossesForDay.length
      ? lossesForDay.reduce((sum: number, t: any) => sum + (Number(t.pnl) || 0), 0) /
        lossesForDay.length
      : 0
    const totalPointsForDay = dayTrades.reduce(
      (sum: number, t: any) => sum + (resolveTradePoints(t) ?? 0),
      0
    )
    const sessionCounts = dayTrades.reduce((acc: Record<string, number>, t: any) => {
      const session = String(t.session || "").trim()
      if (!session) return acc
      acc[session] = (acc[session] || 0) + 1
      return acc
    }, {})
    const modeCounts = dayTrades.reduce((acc: Record<string, number>, t: any) => {
      const mode = String(t.mode ?? t.account_type ?? "").trim()
      if (!mode) return acc
      acc[mode] = (acc[mode] || 0) + 1
      return acc
    }, {})
    const mainSession = Object.entries(sessionCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null
    const mainMode = Object.entries(modeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null

    return {
      totalTradesForDay,
      totalPnlForDay,
      winRateForDay,
      avgRRForDay,
      winningTrades: safeTradeCount(winsForDay.length),
      losingTrades: safeTradeCount(lossesForDay.length),
      bestTradeForDay,
      worstTradeForDay,
      avgWinForDay,
      avgLossForDay,
      totalPointsForDay,
      mainSession,
      mainMode,
    }
  }, [selectedDate, selectedTrades])

  const selectedDayGross = useMemo(() => {
    let grossProfit = 0
    let grossLoss = 0
    for (const t of selectedTrades) {
      const pnl = Number(t.pnl) || 0
      if (pnl > 0) grossProfit += pnl
      else if (pnl < 0) grossLoss += pnl
    }
    return { grossProfit, grossLoss }
  }, [selectedTrades])

  function compactTradeCount(count: number) {
    return count === 1 ? "1 tr" : `${count} tr`
  }

  function formatCalendarDateHeading(dateKey: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey)
    if (!match) return dateKey
    const yearPart = Number(match[1])
    const monthPart = Number(match[2])
    const dayPart = Number(match[3])
    return new Date(yearPart, monthPart - 1, dayPart).toLocaleDateString(
      undefined,
      {
        weekday: "short",
        month: "long",
        day: "numeric",
        year: "numeric",
      }
    )
  }

  function renderCalendarDay(
    day: number | null,
    weekIndex: number,
    keySuffix: string
  ) {
    if (!day) {
      return (
        <div
          key={`empty-${weekIndex}-${keySuffix}`}
          className="tt-calendar-v2-day-cell tt-calendar-v2-day-cell--empty w-full min-h-0"
          aria-hidden
        />
      )
    }

    const data: CalendarDayCellSummary | undefined = dailyData[day]
    const dayKey = toDateKey(year, month, day)
    const isToday = dayKey === tradingTodayKey
    const isSelected = selectedDate === dayKey

    return (
      <div
        key={`day-${weekIndex}-${keySuffix}`}
        role="button"
        tabIndex={0}
        onClick={() => handleDaySelect(day)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            handleDaySelect(day)
          }
        }}
        className={cn(
          "tt-calendar-v2-day-cell w-full min-h-0",
          data?.outcome === "win" && "tt-calendar-v2-day-cell--win",
          data?.outcome === "loss" && "tt-calendar-v2-day-cell--loss",
          data?.outcome === "breakeven" && "tt-calendar-v2-day-cell--breakeven",
          isToday && "tt-calendar-v2-day-cell--today",
          isSelected && "tt-calendar-v2-day-cell--selected"
        )}
      >
        <div className="flex w-full max-w-full flex-col items-center justify-center overflow-hidden leading-tight">
          <div className="tt-calendar-v2-day-num w-full truncate text-center">
            {day}
          </div>

          {data ? (
            <div className="mt-0.5 w-full truncate text-center leading-tight">
              <div className="tt-calendar-v2-day-pnl">
                <SignedFinancialText
                  value={data.pnl}
                  format={(amount) => formatSignedTradeCardPnl(amount)}
                />
              </div>
              {data.tradeCount > 0 ? (
                <div className="tt-calendar-v2-day-trades">
                  {compactTradeCount(safeTradeCount(data.tradeCount))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <>

      <NativeIosPullToRefresh
        onRefresh={async () => {
          await Promise.all([refreshTrades(), refreshAccounts()])
        }}
      >
      <div
        data-tt-calendar-v2=""
        data-tt-native-surface="calendar"
        data-tt-presentation-root=""
        data-tt-presentation-migrated=""
        className="tt-calendar-v2-page min-h-screen pt-3 pb-6 max-md:pt-1 max-md:pb-4"
      >
        <PlatformCalendarHeader
          accountFilter={accountFilter}
          onAccountFilterChange={(val) => {
            setAccountFilter(val)
            setSelectedDate(null)
            setSelectedTrades([])
          }}
          accountOptions={accountFilterOptions}
          selectedMode={selectedMode}
          onModeChange={(val) => {
            setSelectedMode(val)
            setSelectedDate(null)
            setSelectedTrades([])
          }}
        />

        <div className="mx-auto w-full min-w-0 max-w-[1600px] px-4 max-md:px-3 md:px-6 xl:px-8 2xl:px-12">

          {!tradesLoaded ? (
            <SkeletonCalendarPage />
          ) : (
            <>
          <div className="tt-calendar-v2-desktop-workspace">

          {/* LEFT SIDE (CALENDAR) */}
          <div className="tt-calendar-v2-main-card w-full min-w-0 overflow-x-hidden">

            <CalendarV2Toolbar
              accountFilter={accountFilter}
              onAccountFilterChange={(val) => {
                setAccountFilter(val)
                setSelectedDate(null)
                setSelectedTrades([])
              }}
              accountOptions={accountFilterOptions}
              selectedMode={selectedMode}
              onModeChange={(val) => {
                setSelectedMode(val)
                setSelectedDate(null)
                setSelectedTrades([])
              }}
              calendarScope={calendarScope}
              onCalendarScopeChange={(scope) => {
                setCalendarScope(scope)
                setSelectedDate(null)
                setSelectedTrades([])
              }}
              periodLabel={
                calendarScope === "year"
                  ? String(year)
                  : `${currentDate.toLocaleString("default", { month: "long" })} ${year}`
              }
              onPrevPeriod={() =>
                calendarScope === "year" ? changeYear(-1) : changeMonth(-1)
              }
              onNextPeriod={() =>
                calendarScope === "year" ? changeYear(1) : changeMonth(1)
              }
              onGoToCurrentPeriod={goToCurrentPeriod}
              currentPeriodActionLabel={
                calendarScope === "year" ? "This Year" : "Today"
              }
              isPro={isPro}
              copyGroups={copyGroups}
              onAccountPickerOpen={() => setCopyGroupsRequested(true)}
            />

            <div
              className={cn(
                "tt-calendar-v2-grid-block",
                calendarScope === "year" ? "tt-calendar-v2-grid-block--year" : ""
              )}
            >
            {calendarScope === "year" ? (
              <div className="tt-calendar-v2-year-view px-0.5 pb-1 pt-2">
                <CalendarV2YearView
                  overview={yearOverview}
                  onSelectMonth={(selectedMonth) => {
                    const next = new Date(currentDate)
                    next.setMonth(selectedMonth - 1)
                    setCurrentDate(next)
                    setCalendarScope("month")
                    setSelectedDate(null)
                    setSelectedTrades([])
                  }}
                />
              </div>
            ) : null}

            {/* WEEKDAY LABELS — full week on phone; desktop density unchanged */}
            {calendarScope === "year" ? null : (
            <div className="tt-calendar-v2-weekday-row mb-2 grid min-w-0 grid-cols-7 gap-1 text-center text-xs md:gap-2 md:text-sm">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            )}

            {/* CALENDAR GRID */}
            <div
              className={
                calendarScope === "year"
                  ? "hidden"
                  : "tt-calendar-v2-weeks space-y-1 pt-1"
              }
            >
              {weeks.map((week, weekIndex) => {
                const weekHasDays = week.some((day) => day != null)
                if (!weekHasDays) return null

                const weekTotal = Number(getWeekTotal(week) ?? 0)

                return (
                  <div key={weekIndex} className="tt-calendar-v2-week-row">
                    <div className="tt-calendar-v2-week-days grid min-w-0 grid-cols-7 gap-1 lg:hidden">
                      {week.map((day, i) =>
                        renderCalendarDay(day, weekIndex, `m-${i}`)
                      )}
                    </div>

                    <div className="tt-calendar-v2-week-days hidden min-w-0 grid-cols-7 gap-2 lg:grid">
                      {week.map((day, i) =>
                        renderCalendarDay(day, weekIndex, `d-${i}`)
                      )}
                    </div>

                    <div className="tt-calendar-v2-week-total-row relative z-0 mt-0.5 flex w-full justify-end pointer-events-none md:mt-1">
                      <span className="tt-calendar-v2-week-total text-xs md:text-sm">
                        Week:{" "}
                        <SignedFinancialText
                          value={weekTotal}
                          format={(amount) => formatSignedTradeCardPnl(amount)}
                        />
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>

            {calendarScope === "month" ? (
              <div className="tt-calendar-v2-mobile-month-summary mt-3 lg:hidden">
                <MobileWebCalendarMonthSummary stats={monthlyStats} />
              </div>
            ) : null}
            </div>

          </div>

          {/* RIGHT SIDE PANEL — NOW ALIGNED TO TOP */}
          <div
            className={cn(
              "tt-calendar-v2-side-panel w-full min-w-0 max-w-none",
              calendarScope === "month" && !selectedDate && "max-lg:hidden"
            )}
          >

            {selectedDate && selectedDayStats ? (
              <MobileWebCalendarSelectedDayPanel
                displayDateLabel={formatCalendarDateHeading(selectedDate)}
                stats={{
                  totalTradesForDay: selectedDayStats.totalTradesForDay,
                  totalPnlForDay: selectedDayStats.totalPnlForDay,
                  winRateForDay: selectedDayStats.winRateForDay,
                  avgRRForDay: selectedDayStats.avgRRForDay,
                  winningTrades: selectedDayStats.winningTrades,
                  losingTrades: selectedDayStats.losingTrades,
                }}
                trades={selectedTrades}
                accountById={accountById}
                formatPnl={formatPNL}
                grossProfit={selectedDayGross.grossProfit}
                grossLoss={selectedDayGross.grossLoss}
                onOpenTrade={handleOpenTrade}
                onEditTrade={(t) => setEditingTrade({ ...t })}
                onDeleteTrade={handleDeleteTrade}
                onSendTrade={(t) => setSendTradeId(String(t.id))}
                onAnalyzeTrade={handleAnalyzeTrade}
                onImageClick={setSelectedImage}
              />
            ) : null}

            {/* STATS */}
            <div className="tt-calendar-v2-panel tt-calendar-v2-stats-panel">
              {selectedDate && selectedDayStats ? (
                <div className="hidden lg:block">
                  <h3 className="tt-calendar-v2-panel-title mb-1">Selected day</h3>
                  <p className="tt-calendar-v2-panel-subtitle mb-2">
                    {formatCalendarDateHeading(selectedDate)}
                  </p>

                  {selectedDayStats.totalTradesForDay === 0 ? (
                    <p className="tt-calendar-v2-muted text-sm">No trades for this day.</p>
                  ) : (
                    <div className="tt-calendar-v2-stats-body tt-calendar-v2-selected-day-stats grid grid-cols-2 gap-x-2 gap-y-1.5 text-sm">
                      <div className="flex min-w-0 items-baseline justify-between gap-2">
                        <span className="tt-calendar-v2-stats-label truncate">Total P&L</span>
                        <SignedFinancialText
                          value={selectedDayStats.totalPnlForDay}
                          format={(amount) => formatPNL(amount)}
                          className="tt-calendar-v2-stats-value shrink-0 tabular-nums"
                        />
                      </div>
                      <div className="flex min-w-0 items-baseline justify-between gap-2">
                        <span className="tt-calendar-v2-stats-label truncate">Trades</span>
                        <span className="tt-calendar-v2-stats-value shrink-0 tabular-nums">
                          {selectedDayStats.totalTradesForDay}
                        </span>
                      </div>
                      <div className="flex min-w-0 items-baseline justify-between gap-2">
                        <span className="tt-calendar-v2-stats-label truncate">Win rate</span>
                        <span className="tt-calendar-v2-stats-value shrink-0 tabular-nums">
                          {selectedDayStats.winRateForDay.toFixed(1)}%
                        </span>
                      </div>
                      <div className="flex min-w-0 items-baseline justify-between gap-2">
                        <span className="tt-calendar-v2-stats-label truncate">Avg RR</span>
                        <span className="tt-calendar-v2-stats-value shrink-0 tabular-nums">
                          {formatRR(selectedDayStats.avgRRForDay)}
                        </span>
                      </div>
                      <div className="flex min-w-0 items-baseline justify-between gap-2">
                        <span className="tt-calendar-v2-stats-label truncate">Wins</span>
                        <span className="tt-calendar-v2-stats-value shrink-0 tabular-nums">
                          {selectedDayStats.winningTrades}
                        </span>
                      </div>
                      <div className="flex min-w-0 items-baseline justify-between gap-2">
                        <span className="tt-calendar-v2-stats-label truncate">Losses</span>
                        <span className="tt-calendar-v2-stats-value shrink-0 tabular-nums">
                          {selectedDayStats.losingTrades}
                        </span>
                      </div>
                      <div className="flex min-w-0 items-baseline justify-between gap-2">
                        <span className="tt-calendar-v2-stats-label truncate">Best</span>
                        <SignedFinancialText
                          value={selectedDayStats.bestTradeForDay}
                          format={(amount) => formatPNL(amount)}
                          className="tt-calendar-v2-stats-value shrink-0 tabular-nums"
                        />
                      </div>
                      <div className="flex min-w-0 items-baseline justify-between gap-2">
                        <span className="tt-calendar-v2-stats-label truncate">Worst</span>
                        <SignedFinancialText
                          value={selectedDayStats.worstTradeForDay}
                          format={(amount) => formatPNL(amount)}
                          className="tt-calendar-v2-stats-value shrink-0 tabular-nums"
                        />
                      </div>
                      <div className="col-span-2 flex min-w-0 items-baseline justify-between gap-2">
                        <span className="tt-calendar-v2-stats-label truncate">Total points</span>
                        <span className="tt-calendar-v2-stats-value shrink-0 tabular-nums">
                          {formatDecimal(selectedDayStats.totalPointsForDay, 2)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <h3 className="tt-calendar-v2-panel-title mb-3">
                    {calendarScope === "year"
                      ? "Yearly Statistics"
                      : "Monthly Statistics"}
                  </h3>
                  <CalendarMonthlyStats
                    stats={scopePeriodStats}
                    formatPNL={formatPNL}
                    hasAnyTrades={hasTradesOutsideCurrentMonthScope}
                    loading={scopeStatsLoading}
                    error={scopeStatsError}
                    variant="calendarV2"
                  />
                </>
              )}
            </div>

            {selectedDate ? (
              <div className="tt-calendar-v2-day-trades hidden lg:block">
                <h3 className="tt-calendar-v2-panel-title mb-2">
                  {formatCalendarDateHeading(selectedDate)}
                </h3>

                {selectedTrades.length === 0 ? (
                  <p className="tt-calendar-v2-muted text-center text-sm">
                    No trades this day
                  </p>
                ) : (
                  <div className="tt-calendar-v2-day-trades-list flex w-full flex-col gap-2">
                    {selectedTrades.map((trade) => (
                      <div key={trade.id} className="tt-calendar-v2-trade-card-host w-full min-w-0">
                        <TradesPageTradeCard
                          trade={trade}
                          accountRow={accountById[String(trade.account_id ?? "")]}
                          accounts={Object.values(accountById)}
                          shareProfile={shareProfile}
                          attachedReel={tradeReelsByTradeId[String(trade.id)] ?? null}
                          onOpenReplay={() => {
                            const reel = tradeReelsByTradeId[String(trade.id)]
                            if (reel) setSelectedReplay(reel)
                          }}
                          onEdit={(t) => setEditingTrade({ ...t })}
                          onDelete={handleDeleteTrade}
                          onSendClick={(t) => setSendTradeId(String(t.id))}
                          onAnalyze={handleAnalyzeTrade}
                          onImageClick={setSelectedImage}
                          onTradeUpdated={(updated) => {
                            setSelectedTrades((prev) =>
                              prev.map((row) =>
                                String(row.id) === String(updated.id)
                                  ? { ...row, ...updated }
                                  : row
                              )
                            )
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

          </div>

          </div>
            </>
          )}

        </div>

      </div>
      </NativeIosPullToRefresh>
      <TradesPageOverlays
        selectedImage={selectedImage}
        selectedTrade={null}
        editingTrade={editingTrade}
        showPerformanceShare={false}
        sendTradeId={sendTradeId}
        tradesForPerformanceSharePool={[]}
        gateProfile={null}
        onCloseImageLightbox={() => setSelectedImage(null)}
        onCloseSelectedTrade={() => {}}
        onCloseEditForm={() => setEditingTrade(null)}
        onTradeFormSaved={() => void handleTradeFormSaved()}
        onClosePerformanceShare={() => {}}
        onCloseSendModal={() => setSendTradeId(null)}
        onEditTrade={(t) => setEditingTrade({ ...t })}
        onDeleteTrade={handleDeleteTrade}
        onSendTrade={(t) => setSendTradeId(String(t.id))}
        onAnalyzeTrade={handleAnalyzeTrade}
        onImageClick={setSelectedImage}
      />
      <ReelViewer
        reel={selectedReplay}
        creator={
          shareProfile
            ? {
                username: shareProfile.username,
                avatar_url: shareProfile.avatar_url,
                name: shareProfile.name,
              }
            : null
        }
        onClose={() => setSelectedReplay(null)}
      />
      <ConfirmModal {...confirmModalProps} />
    </>
  )
}