"use client"

import { isBackendV2Enabled } from "@/lib/backendV2/flags.ts"
import { DEFAULT_TRADES_PAGE_ADVANCED_FILTERS } from "@/lib/tradesPageFilters.ts"
import { useTradesListV2 } from "@/lib/trades/useTradesListV2.ts"
import { tradesListV2Active, resolveTradesListV2Mode } from "@/lib/trades/tradesListV2Eligibility.ts"
import type { PsychologyAnalyticsScopePrefs } from "./psychologyAnalyticsScopePrefs.ts"

/** Owner trades for psychology scope via V2 (no automatic fullHistory). */
export function usePsychologyScopedTrades(
  userId: string | null | undefined,
  prefs: PsychologyAnalyticsScopePrefs
) {
  const v2Active =
    isBackendV2Enabled("tradesList") &&
    isBackendV2Enabled("tradeJournalSummaryV2") &&
    tradesListV2Active(
      resolveTradesListV2Mode({
        userId,
        chartDrilldown: null,
        accountFilter: prefs.accountFilter,
        selectedDate: prefs.selectedDate ?? "",
        advancedFilters: DEFAULT_TRADES_PAGE_ADVANCED_FILTERS,
      })
    )

  const v2 = useTradesListV2({
    userId,
    enabled: v2Active,
    /** Psychology page — complete scoped cursor (RPC date bounds apply first). */
    fetchAllPages: true,
    accountFilter: prefs.accountFilter,
    accountTypeFilter: prefs.accountTypeFilter,
    showPublicOnly: prefs.showPublicOnly,
    timeframe: prefs.timeFilter,
    customRangeStart: prefs.customRangeStart ?? "",
    customRangeEnd: prefs.customRangeEnd ?? "",
    selectedDate: prefs.selectedDate ?? "",
    resultFilter: "all",
    sortBy: "newest",
    searchQuery: "",
    advancedFilters: DEFAULT_TRADES_PAGE_ADVANCED_FILTERS,
  })

  return {
    v2Active,
    trades: v2.trades,
    loading: v2.loading,
    hasMore: v2.hasMore,
    loadMore: v2.loadMore,
    error: v2.error,
  }
}