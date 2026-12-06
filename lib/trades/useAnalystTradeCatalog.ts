"use client"

import { isBackendV2Enabled } from "@/lib/backendV2/flags.ts"
import { DEFAULT_TRADES_PAGE_ADVANCED_FILTERS } from "@/lib/tradesPageFilters.ts"
import { useTradesListV2 } from "./useTradesListV2.ts"

/** Bounded analyst trade picker — paginated V2 catalog instead of `fullHistory`. */
export function useAnalystTradeCatalog(userId: string | null | undefined) {
  const v2Enabled =
    isBackendV2Enabled("tradesList") &&
    isBackendV2Enabled("tradeJournalSummaryV2") &&
    Boolean(userId?.trim())

  const result = useTradesListV2({
    userId,
    enabled: v2Enabled,
    fetchAllPages: false,
    accountFilter: "all",
    accountTypeFilter: "all",
    showPublicOnly: false,
    timeframe: "all",
    customRangeStart: "",
    customRangeEnd: "",
    resultFilter: "all",
    sortBy: "newest",
    searchQuery: "",
    advancedFilters: DEFAULT_TRADES_PAGE_ADVANCED_FILTERS,
  })
  return result
}