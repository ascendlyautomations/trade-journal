import { clearTradeAnalysisHistoryCache } from "../analyst/tradeAnalysisHistoryCache.ts"

/** Targeted AI cache clears — no journal/social/financial global invalidation. */
export function invalidateBackendV2AiCaches(userId?: string): void {
  clearTradeAnalysisHistoryCache(userId)
}