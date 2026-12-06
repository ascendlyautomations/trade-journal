"use client"

import { useEffect, useMemo, useState } from "react"
import { supabase } from "@/lib/supabaseClient"
import { loadTradeDetailOwnerComparison } from "./tradeDetailOwnerComparisonRepository"
import {
  mapTradeDetailOwnerComparisonBundle,
  tradeDetailComparisonFilterContext,
  type TradeDetailCohortBundle,
  type TradeDetailComparisonFilterContext,
} from "./tradeDetailAnalytics"
import { useSyncExternalStore } from "react"

let comparisonEpoch = 0
const listeners = new Set<() => void>()

export function bumpTradeDetailComparisonCache(): void {
  comparisonEpoch += 1
  listeners.forEach((l) => l())
}

function subscribeComparisonEpoch(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

function getComparisonEpoch(): number {
  return comparisonEpoch
}

export function useTradeDetailOwnerComparison(
  trade: Record<string, unknown> | null | undefined
): {
  loading: boolean
  error: string | null
  bundle: TradeDetailCohortBundle | null
  filterContext: TradeDetailComparisonFilterContext
} {
  const tradeId = trade?.id != null ? String(trade.id) : ""
  const epoch = useSyncExternalStore(subscribeComparisonEpoch, getComparisonEpoch)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [bundle, setBundle] = useState<TradeDetailCohortBundle | null>(null)

  const filterContext = useMemo(
    () => tradeDetailComparisonFilterContext(trade ?? {}),
    [trade]
  )

  useEffect(() => {
    if (!tradeId) {
      setBundle(null)
      setError(null)
      setLoading(false)
      return
    }
    let cancelled = false
    const controller = new AbortController()
    setLoading(true)
    setError(null)

    void loadTradeDetailOwnerComparison(supabase, tradeId, {
      signal: controller.signal,
    })
      .then((payload) => {
        if (cancelled) return
        setBundle(mapTradeDetailOwnerComparisonBundle(payload.data))
      })
      .catch((err) => {
        if (cancelled || controller.signal.aborted) return
        setError(err instanceof Error ? err.message : "Comparison unavailable")
        setBundle(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [tradeId, epoch])

  return { loading, error, bundle, filterContext }
}

/** Hook comparison cache to trades invalidation (mutations). */