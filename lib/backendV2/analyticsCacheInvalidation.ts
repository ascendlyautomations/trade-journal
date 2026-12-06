import { invalidateAnalyticsDashboardV3Cache } from "./analyticsDashboardV3Cache.ts"
import { clearAnalyticsDailyRangeCache } from "./analyticsDailyRangeCache.ts"
import { clearDashboardChartsV3Cache } from "./analyticsDashboardChartsV3Cache.ts"

/** Invalidate authoritative analytics RPC caches after trade/account mutations. */
export function invalidateBackendV2AnalyticsCaches(userId?: string): void {
  invalidateAnalyticsDashboardV3Cache(userId)
  clearAnalyticsDailyRangeCache(userId)
  clearDashboardChartsV3Cache()
  void import("../trades/tradesListV2Invalidation.ts")
    .then(({ bumpTradesListV2Invalidation }) => bumpTradesListV2Invalidation(userId))
    .catch(() => {})
  void import("../trade/useTradeDetailOwnerComparison.ts")
    .then(({ bumpTradeDetailComparisonCache }) => bumpTradeDetailComparisonCache())
    .catch(() => {})
}