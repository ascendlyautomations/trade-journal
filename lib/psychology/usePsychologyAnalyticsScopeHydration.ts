"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useUserProfile } from "@/lib/useUserProfile"
import { isProActive } from "@/lib/subscription"
import { useCachedAccounts, useCachedTrades } from "@/lib/useAppDataCache"
import { usePsychologyScopedTrades } from "./usePsychologyScopedTrades.ts"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import { useCopyTradingGroups } from "@/lib/useCopyTradingGroups"
import type { AccountRowForDisplay } from "@/lib/tradeAccountDisplay"
import {
  isCopyGroupFilterValue,
  shouldFetchCopyTradingGroupsForFilter,
} from "@/lib/tradeAccountSelection"
import {
  hydratePsychologySession,
  type PsychologySessionSnapshot,
} from "./hydratePsychologySession.ts"
import {
  computePsychologyInsightsUnlockProgress,
  type PsychologyInsightsUnlockProgress,
} from "./unlockProgress.ts"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
import type { PsychologyCoachSummary } from "./reports/coach.ts"
import type { PsychologyAnalyticsReport, PsychologyCoachFacts } from "./reports/types.ts"
import type { TraderDailyCheckIn } from "@/lib/dailyCheckIn/types"
import type { PsychologyReportTrade } from "./reports/types.ts"
import type { PsychologyAnalyticsScope } from "./psychologyScope.ts"
import { createPsychologyAnalyticsScope } from "./psychologyScope.ts"
import { formatPsychologyDashboardScopeLabel } from "./psychologyScopeLabel.ts"
import { filterTradesForPsychologyScope } from "./filterScopeTrades.ts"
import {
  initialPsychologyAnalyticsScopePrefs,
  savePsychologyAnalyticsScopePrefs,
  type PsychologyAnalyticsScopePrefs,
} from "./psychologyAnalyticsScopePrefs.ts"
import { buildBehavioralPatternInsights } from "./behavioralPatternInsights.ts"
import { computeScopePsychologyTradeMetrics } from "./scopePsychologyTradeMetrics.ts"

export function usePsychologyAnalyticsScopeHydration() {
  const { user, profile } = useUserProfile()
  const isPro = isProActive(profile)
  const { accounts } = useCachedAccounts(user?.id)
  const [prefs, setPrefs] = useState<PsychologyAnalyticsScopePrefs>(() =>
    initialPsychologyAnalyticsScopePrefs()
  )
  const psychologyV2 =
    isBackendV2Enabled("tradesList") &&
    isBackendV2Enabled("tradeJournalSummaryV2")
  const scoped = usePsychologyScopedTrades(user?.id, prefs)
  const { trades: legacyTrades, loading: legacyTradesLoading } = useCachedTrades(
    user?.id
  )
  const ownerTrades = psychologyV2 && scoped.v2Active ? scoped.trades : legacyTrades
  const tradesLoading =
    psychologyV2 && scoped.v2Active ? scoped.loading : legacyTradesLoading
  const tradesReady = !tradesLoading
  const [copyGroupsRequested, setCopyGroupsRequested] = useState(false)
  useEffect(() => {
    if (isCopyGroupFilterValue(prefs.accountFilter)) {
      setCopyGroupsRequested(true)
    }
  }, [prefs.accountFilter])
  const { copyGroups } = useCopyTradingGroups(
    user?.id,
    shouldFetchCopyTradingGroupsForFilter(copyGroupsRequested, prefs.accountFilter) || Boolean(isPro)
  )
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [report, setReport] = useState<PsychologyAnalyticsReport | null>(null)
  const [facts, setFacts] = useState<PsychologyCoachFacts | null>(null)
  const [summary, setSummary] = useState<PsychologyCoachSummary | null>(null)
  const [unlock, setUnlock] = useState<PsychologyInsightsUnlockProgress | null>(null)
  const [checkIns, setCheckIns] = useState<TraderDailyCheckIn[]>([])
  const [journalTrades, setJournalTrades] = useState<PsychologyReportTrade[]>([])
  const [scope, setScope] = useState<PsychologyAnalyticsScope | null>(null)

  const accountById = useMemo(() => {
    const map: Record<string, AccountRowForDisplay> = {}
    for (const row of accounts) {
      map[String(row.id)] = row as AccountRowForDisplay
    }
    return map
  }, [accounts])

  const scopedTradeRecords = useMemo(() => {
    if (!user?.id || !tradesReady) return []
    const rows = ownerTrades.filter((t) => String(t.mode ?? "") !== "backtest")
    return filterTradesForPsychologyScope(rows, {
      accountFilter: prefs.accountFilter,
      accountTypeFilter: prefs.accountTypeFilter,
      timeFilter: prefs.timeFilter,
      selectedDate: prefs.selectedDate,
      customRangeStart: prefs.customRangeStart,
      customRangeEnd: prefs.customRangeEnd,
      showPublicOnly: prefs.showPublicOnly,
      accountById,
      copyGroups,
    })
  }, [user?.id, tradesReady, ownerTrades, prefs, accountById, copyGroups])

  const scopeLabel = useMemo(
    () =>
      formatPsychologyDashboardScopeLabel({
        timeFilter: prefs.timeFilter,
        selectedDate: prefs.selectedDate ?? "",
        customRangeStart: prefs.customRangeStart,
        customRangeEnd: prefs.customRangeEnd,
        accountFilter: prefs.accountFilter,
      }),
    [prefs]
  )

  const behavioralPatternCards = useMemo(
    () => buildBehavioralPatternInsights(journalTrades, checkIns),
    [journalTrades, checkIns]
  )

  const scopePsychologyMetrics = useMemo(
    () => computeScopePsychologyTradeMetrics(journalTrades),
    [journalTrades]
  )

  const applyPrefs = useCallback((next: PsychologyAnalyticsScopePrefs) => {
    setPrefs(next)
    savePsychologyAnalyticsScopePrefs(next)
  }, [])

  useEffect(() => {
    if (!user?.id || !tradesReady) {
      setReady(!user?.id)
      return
    }

    let cancelled = false
    setReady(false)
    setLoadError(null)

    void (async () => {
      try {
        const snapshot: PsychologySessionSnapshot = await hydratePsychologySession(
          user.id,
          scopedTradeRecords,
          {
            scopeLabel,
            forceRebuild: true,
          }
        )
        if (cancelled) return
        setReport(snapshot.report)
        setFacts(snapshot.facts)
        setSummary(snapshot.summary)
        setCheckIns(snapshot.checkIns)
        setJournalTrades(snapshot.journalTrades)
        const scopeState = createPsychologyAnalyticsScope(
          user.id,
          scopeLabel,
          scopedTradeRecords
        )
        setScope(scopeState)
        setUnlock(
          computePsychologyInsightsUnlockProgress(
            snapshot.journalTrades,
            snapshot.checkIns
          )
        )
      } catch (error) {
        if (!cancelled) {
          setLoadError(toUserFacingErrorMessage(error))
        }
      } finally {
        if (!cancelled) setReady(true)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [user?.id, tradesReady, scopedTradeRecords, scopeLabel])

  return {
    ready,
    loadError,
    report,
    facts,
    summary,
    unlock,
    checkIns,
    journalTrades,
    scope,
    scopeLabel,
    prefs,
    applyPrefs,
    accounts,
    copyGroups,
    behavioralPatternCards,
    scopePsychologyMetrics,
    isPro,
  }
}