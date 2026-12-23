"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import type { PreferenceRuleContext } from "@/lib/analytics/preferenceCompliance"
import {
  buildTradingRulesComplianceAnalytics,
  complianceTradesFromRows,
  type TradingRulesComplianceAnalytics,
} from "@/lib/analytics/tradingRulesComplianceAnalytics"
import { filterTradingRulesComplianceForFreeTier } from "@/lib/analytics/tradingRulesPlanTier"
import { TRADING_PREFERENCE_BUNDLE_INVALIDATED_EVENT } from "@/lib/analytics/tradingPreferenceBundleEvents"
import {
  loadTradingPreferenceBundle,
} from "@/lib/analytics/tradingPreferencesStore"
import { supabase } from "@/lib/supabaseClient"

export function useTradingRulesCompliance(
  userId: string | null | undefined,
  trades: readonly Record<string, unknown>[],
  enabled: boolean,
  options?: { freeTierOnly?: boolean }
) {
  const [context, setContext] = useState<PreferenceRuleContext | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    setError(null)
    try {
      setContext(await loadTradingPreferenceBundle(supabase, userId))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load trading rules.")
      setContext(null)
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    if (!userId) {
      setContext(null)
      return
    }
    void load()
  }, [load, userId])

  useEffect(() => {
    if (!userId || typeof window === "undefined") return
    const onInvalidated = (event: Event) => {
      const detail = (event as CustomEvent<{ userId?: string }>).detail
      if (detail?.userId && detail.userId !== userId) return
      void load()
    }
    window.addEventListener(TRADING_PREFERENCE_BUNDLE_INVALIDATED_EVENT, onInvalidated)
    return () =>
      window.removeEventListener(TRADING_PREFERENCE_BUNDLE_INVALIDATED_EVENT, onInvalidated)
  }, [load, userId])

  const analytics: TradingRulesComplianceAnalytics | null = useMemo(() => {
    if (!enabled || !context) return null
    const rows = complianceTradesFromRows(trades)
    if (rows.length === 0) return null
    const built = buildTradingRulesComplianceAnalytics(rows, context)
    return options?.freeTierOnly
      ? filterTradingRulesComplianceForFreeTier(built)
      : built
  }, [context, enabled, options?.freeTierOnly, trades])

  return { analytics, loading, error, context, reload: load }
}
