"use client"

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabaseClient"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import { loadAnalyticsDashboardBootstrapV3 } from "@/lib/backendV2/analyticsDashboardBootstrapV3Repository"
import { accountLifetimeRealizedPnLFromV3Bootstrap } from "@/lib/analytics/accountLifetimeRealizedPnl"

export function useAccountLifetimeRealizedPnL(
  userId: string | null | undefined,
  accountId: string | null | undefined,
  fallbackFromTrades: number
): { lifetimePnL: number; loading: boolean; source: "v3" | "trades" } {
  const v3Enabled = isBackendV2Enabled("dashboardAnalyticsV3")
  const [loading, setLoading] = useState(false)
  const [v3PnL, setV3PnL] = useState<number | null>(null)

  useEffect(() => {
    if (!v3Enabled || !userId?.trim() || !accountId?.trim()) {
      setV3PnL(null)
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    void loadAnalyticsDashboardBootstrapV3(supabase, userId)
      .then((loaded) => {
        if (cancelled) return
        setV3PnL(
          accountLifetimeRealizedPnLFromV3Bootstrap(
            loaded.bootstrap,
            accountId
          )
        )
      })
      .catch(() => {
        if (!cancelled) setV3PnL(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [v3Enabled, userId, accountId])

  if (v3Enabled && v3PnL != null) {
    return { lifetimePnL: v3PnL, loading, source: "v3" }
  }
  return { lifetimePnL: fallbackFromTrades, loading: false, source: "trades" }
}