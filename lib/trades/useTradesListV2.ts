"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { supabase } from "@/lib/supabaseClient"
import { loadTradesListBootstrapV2 } from "@/lib/backendV2/tradesListBootstrapV2Repository"
import { mapOwnerJournalSummaryWireToTradeRow } from "@/lib/trades/tradeSummaryJournalRowMapper"
import {
  buildTradesListV2RpcArgs,
  tradesListV2QueryCacheKey,
} from "@/lib/trades/tradesListV2Query"
import type { TradesPageAdvancedFilters, TradesResultFilter } from "@/lib/tradesPageFilters"
import type { TradesSortKey } from "@/lib/tradesSort"

export const TRADES_LIST_V2_PAGE_SIZE = 40

export type UseTradesListV2Input = {
  userId: string | null | undefined
  enabled: boolean
  /** When true, auto-paginate until the filtered RPC cursor is exhausted (bounded RPC pages, not fullHistory). */
  fetchAllPages?: boolean
  accountFilter: string
  accountTypeFilter: string
  showPublicOnly: boolean
  timeframe: string
  customRangeStart: string
  customRangeEnd: string
  selectedDate?: string
  resultFilter: TradesResultFilter
  sortBy: TradesSortKey
  searchQuery: string
  advancedFilters: TradesPageAdvancedFilters
}

export function useTradesListV2(input: UseTradesListV2Input) {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [cursor, setCursor] = useState<string | null>(null)
  const generationRef = useRef(0)
  const cursorRef = useRef<string | null>(null)

  const baseArgs = useMemo(
    () =>
      buildTradesListV2RpcArgs({
        limit: TRADES_LIST_V2_PAGE_SIZE,
        cursor: null,
        accountFilter: input.accountFilter,
        accountTypeFilter: input.accountTypeFilter,
        showPublicOnly: input.showPublicOnly,
        timeframe: input.timeframe,
        customRangeStart: input.customRangeStart,
        customRangeEnd: input.customRangeEnd,
        selectedDate: input.selectedDate,
        resultFilter: input.resultFilter,
        sortBy: input.sortBy,
        searchQuery: input.searchQuery,
        advancedFilters: input.advancedFilters,
      }),
    [
      input.accountFilter,
      input.accountTypeFilter,
      input.showPublicOnly,
      input.timeframe,
      input.customRangeStart,
      input.customRangeEnd,
      input.selectedDate,
      input.resultFilter,
      input.sortBy,
      input.searchQuery,
      input.advancedFilters,
    ]
  )

  const queryKey = useMemo(() => {
    if (!input.userId) return ""
    return tradesListV2QueryCacheKey(input.userId, baseArgs)
  }, [input.userId, baseArgs])

  const fetchPage = useCallback(
    async (mode: "reset" | "more", requestGen: number) => {
      if (!input.enabled || !input.userId) return
      const useCursor = mode === "more" ? cursorRef.current : null
      const args = {
        ...buildTradesListV2RpcArgs({
          limit: TRADES_LIST_V2_PAGE_SIZE,
          cursor: useCursor,
          accountFilter: input.accountFilter,
          accountTypeFilter: input.accountTypeFilter,
          showPublicOnly: input.showPublicOnly,
          timeframe: input.timeframe,
          customRangeStart: input.customRangeStart,
          customRangeEnd: input.customRangeEnd,
          selectedDate: input.selectedDate,
          resultFilter: input.resultFilter,
          sortBy: input.sortBy,
          searchQuery: input.searchQuery,
          advancedFilters: input.advancedFilters,
        }),
      }

      const payload = await loadTradesListBootstrapV2(supabase, args)
      if (generationRef.current !== requestGen) return

      const mapped = payload.data.trades.map(mapOwnerJournalSummaryWireToTradeRow)
      setRows((prev) => {
        if (mode === "reset") return mapped
        const seen = new Set(prev.map((r) => String(r.id)))
        const merged = [...prev]
        for (const row of mapped) {
          const id = String(row.id)
          if (!seen.has(id)) {
            seen.add(id)
            merged.push(row)
          }
        }
        return merged
      })
      const next = payload.data.page_meta.has_more
        ? payload.data.next_cursor ?? null
        : null
      cursorRef.current = next
      setCursor(next)
      setHasMore(Boolean(next))
    },
    [input]
  )

  useEffect(() => {
    if (!input.enabled || !input.userId) {
      setRows([])
      setError(null)
      setHasMore(false)
      cursorRef.current = null
      setCursor(null)
      return
    }

    const gen = ++generationRef.current
    cursorRef.current = null
    setCursor(null)
    setLoading(true)
    setError(null)

    void (async () => {
      try {
        await fetchPage("reset", gen)
        if (input.fetchAllPages) {
          let guard = 0
          while (cursorRef.current && generationRef.current === gen && guard < 200) {
            guard += 1
            await fetchPage("more", gen)
          }
        }
      } catch (err) {
        if (generationRef.current !== gen) return
        setError(err instanceof Error ? err.message : "Trades list failed")
        setRows([])
        setHasMore(false)
      } finally {
        if (generationRef.current === gen) setLoading(false)
      }
    })()
  }, [input.enabled, input.userId, input.fetchAllPages, queryKey, fetchPage])

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || loading) return
    const gen = generationRef.current
    setLoadingMore(true)
    try {
      await fetchPage("more", gen)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load more failed")
    } finally {
      setLoadingMore(false)
    }
  }, [fetchPage, hasMore, loading, loadingMore])

  const refresh = useCallback(async () => {
    if (!input.enabled || !input.userId) return
    const gen = ++generationRef.current
    setLoading(true)
    setError(null)
    try {
      await fetchPage("reset", gen)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refresh failed")
    } finally {
      setLoading(false)
    }
  }, [fetchPage, input.enabled, input.userId])

  return {
    trades: rows,
    loading,
    loadingMore,
    error,
    hasMore,
    loadMore,
    refresh,
    v2Active: input.enabled,
  }
}