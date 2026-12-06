import type { SupabaseClient } from "@supabase/supabase-js"
import { invalidateTradesCache } from "@/lib/appDataCache"
import { ensureAccountsLoaded } from "@/lib/appDataCache"
import { invalidateTradingAccountsSettingsCache } from "@/lib/tradingAccountsSettingsCache"
import { invalidateBrokerEnrichmentPendingCount } from "@/lib/brokerEnrichment/brokerEnrichmentPendingCount"
import { queueBrokerEnrichment } from "@/lib/brokerEnrichment/queueBrokerEnrichment"
import { invalidateCopyTradingGroupsCache } from "@/lib/copyTradingGroups"
import {
  clearBrokerIntegrationsSessionCache,
  invalidateBrokerConnectionAccountsCache,
} from "./brokerIntegrationsSessionCache"

export type BrokerImportReconciliationInput = {
  userId: string
  client: SupabaseClient
  connectionId?: string
  newTradeIds?: readonly string[]
}

/** Targeted journal/financial/analytics bumps after confirmed broker or CSV import. */
export async function reconcileBrokerImportMutation(
  input: BrokerImportReconciliationInput
): Promise<void> {
  const userId = input.userId.trim()
  if (!userId) return

  invalidateTradesCache(userId)
  invalidateTradingAccountsSettingsCache(userId)
  invalidateBrokerEnrichmentPendingCount(userId)
  invalidateCopyTradingGroupsCache(userId)
  clearBrokerIntegrationsSessionCache(userId)
  if (input.connectionId) {
    invalidateBrokerConnectionAccountsCache(userId, input.connectionId)
  }

  void import("../backendV2/financialCacheInvalidation.ts").then(
    ({ invalidateBackendV2FinancialCaches }) =>
      invalidateBackendV2FinancialCaches(userId, ["prop_firm_bootstrap"])
  )
  void import("../backendV2/analyticsCacheInvalidation.ts")
    .then((mod) => {
      if (typeof mod.invalidateBackendV2AnalyticsCaches === "function") {
        mod.invalidateBackendV2AnalyticsCaches(userId)
      }
    })
    .catch(() => {})
  void import("../backendV2/e2ToolsCacheInvalidation.ts").then(
    ({ invalidateBackendV2ToolsCaches }) => invalidateBackendV2ToolsCaches(userId)
  )
  void import("../backendV2/aiCacheInvalidation.ts").then(
    ({ invalidateBackendV2AiCaches }) => invalidateBackendV2AiCaches(userId)
  )

  void ensureAccountsLoaded(input.client, userId, { force: true })

  const ids = input.newTradeIds?.filter(Boolean) ?? []
  if (ids.length > 0) {
    queueBrokerEnrichment(ids)
  }

  void import("../progression/progressionMutationReconciliation.ts").then(
    ({ reconcileUserProgressionMutation }) =>
      reconcileUserProgressionMutation({
        userId,
        kinds: ["imports", "journal"],
        fromUserAction: true,
      })
  )
}