import { clearBacktestLabTradeCache } from "../backtest/backtestLabTradeCache.ts"
import { clearVaultPreviewSessionCache } from "../vault/vaultPreviewSessionCache.ts"
import { clearBrokerIntegrationsSessionCache } from "../integrations/brokerIntegrationsSessionCache.ts"

/** Backtest / Vault / broker UI session caches — no journal-wide trade cache clear. */
export function invalidateBackendV2ToolsCaches(userId?: string): void {
  clearBacktestLabTradeCache(userId)
  clearVaultPreviewSessionCache(userId)
  clearBrokerIntegrationsSessionCache(userId)
}