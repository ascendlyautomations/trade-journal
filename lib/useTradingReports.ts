"use client"

import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react"
import { subscribeAppDataCache } from "@/lib/appDataCache"
import type { DashboardTradingReportScope } from "@/lib/dashboardTradingReportScope"
import { dashboardTradingReportScopeFingerprint } from "@/lib/dashboardTradingReportScope"
import {
  ensureTradingReportsLoaded,
  getNewTradingReportBadge,
  getTradingReportFromSnapshot,
  getTradingReportsSnapshot,
  isTradingReportsLoading,
  subscribeTradingReportsCache,
  tradingReportsTradeFingerprint,
} from "@/lib/tradingReports/tradingReportCache"
import { markTradingReportSeen, subscribeTradingReportSeen } from "@/lib/tradingReports/tradingReportSeen"
import type { TradingReportPeriodKey } from "@/lib/tradingReports/tradingReportTypes"
import { supabase } from "@/lib/supabaseClient"
import {
  loadTradingPreferenceBundle,
} from "@/lib/analytics/tradingPreferencesStore"
import type { PreferenceRuleContext } from "@/lib/analytics/preferenceCompliance"

export function useTradingReports(
  userId: string | null | undefined,
  trades: any[],
  scope?: DashboardTradingReportScope
) {
  const tradesRef = useRef(trades)
  tradesRef.current = trades

  const tradesFingerprint = useMemo(
    () => tradingReportsTradeFingerprint(trades),
    [trades]
  )

  const scopeFingerprint = useMemo(
    () =>
      scope
        ? dashboardTradingReportScopeFingerprint(scope)
        : "all|all|",
    [scope]
  )

  const subscribe = useCallback(
    (listener: () => void) => {
      const unsubReports = subscribeTradingReportsCache(listener)
      const unsubTrades = subscribeAppDataCache(listener)
      const unsubSeen = subscribeTradingReportSeen(listener)
      return () => {
        unsubReports()
        unsubTrades()
        unsubSeen()
      }
    },
    []
  )

  const snapshot = useSyncExternalStore(
    subscribe,
    () => getTradingReportsSnapshot(userId),
    () => null
  )

  const loading = useSyncExternalStore(
    subscribe,
    () => isTradingReportsLoading(userId),
    () => false
  )

  const newBadge = useSyncExternalStore(
    subscribe,
    () => getNewTradingReportBadge(userId),
    () => null
  )

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    void (async () => {
      let preferences: PreferenceRuleContext | null = null
      try {
        preferences = await loadTradingPreferenceBundle(supabase, userId)
      } catch {
        preferences = null
      }
      if (cancelled) return
      ensureTradingReportsLoaded(tradesRef.current, userId, {
        preferences,
        scopeFingerprint,
      })
    })()
    return () => {
      cancelled = true
    }
  }, [userId, tradesFingerprint, scopeFingerprint])

  const getReport = useCallback(
    (periodKey: TradingReportPeriodKey) =>
      getTradingReportFromSnapshot(userId, periodKey),
    [userId, snapshot]
  )

  const markSeen = useCallback(
    (periodKey: TradingReportPeriodKey) => {
      if (!userId) return
      markTradingReportSeen(userId, periodKey)
    },
    [userId]
  )

  return {
    snapshot,
    loading,
    newBadge,
    getReport,
    markSeen,
  }
}
