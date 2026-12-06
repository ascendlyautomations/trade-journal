import type { AnalyticsDashboardBootstrapV3 } from "@/lib/backendV2/analyticsDashboardV3Contracts"
import { flexNum } from "@/lib/backendV2/analyticsDashboardV3Contracts"

/** Lifetime realized P&L for one account from V3 `all` preset metrics (no full journal). */
export function accountLifetimeRealizedPnLFromV3Bootstrap(
  bootstrap: AnalyticsDashboardBootstrapV3 | null | undefined,
  accountId: string
): number | null {
  if (!bootstrap || !accountId.trim()) return null
  const row = bootstrap.data.account_preset_metrics?.find(
    (r) => r.account_id === accountId
  )
  const metrics = row?.presets?.all?.metrics
  if (!metrics) return null
  return flexNum(metrics.net_pnl) ?? 0
}