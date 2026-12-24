"use client"

import { useCallback, useSyncExternalStore } from "react"
import {
  isAnalyticsHistoryComplete,
  subscribeAppDataCache,
} from "@/lib/appDataCache"

/**
 * When dashboard KPIs skip analytics-history trade loads (V3 RPC path), trading
 * reports need the full journal before showing period previews (avoids clipped counts).
 */
export function useDashboardReportJournalReady(
  userId: string | null | undefined,
  requiresFullJournal: boolean
): { ready: boolean; waitingForHistory: boolean } {
  const subscribe = useCallback(
    (listener: () => void) => subscribeAppDataCache(listener),
    []
  )

  const historyComplete = useSyncExternalStore(
    subscribe,
    () => isAnalyticsHistoryComplete(userId),
    () => true
  )

  const ready = !requiresFullJournal || historyComplete
  return {
    ready,
    waitingForHistory: requiresFullJournal && !historyComplete,
  }
}