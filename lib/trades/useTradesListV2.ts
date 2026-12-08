"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { supabase } from "@/lib/supabaseClient"
import { loadTradesListBootstrapV2 } from "@/lib/backendV2/tradesListBootstrapV2Repository"
import { mapOwnerJournalSummaryWireToTradeRow } from "@/lib/trades/tradeSummaryJournalRowMapper"
import {
  buildTradesListV2RpcArgs,
  tradesListV2AdvancedFiltersKey,
  tradesListV2QueryCacheKey,
} from "@/lib/trades/tradesListV2Query"
import type { TradesPageAdvancedFilters, TradesResultFilter } from "@/lib/tradesPageFilters"
import type { TradesSortKey } from "@/lib/tradesSort"
import {
  subscribeTradesListV2Invalidation,
  tradesListV2InvalidationEpoch,
} from "@/lib/trades/tradesListV2Invalidation"
import {
  getTradesListV2SessionCache,
  setTradesListV2SessionCache,
} from "@/lib/trades/tradesListV2SessionCache"
import {
  applyTradesListV2SessionCache,
  resolveTradesListV2InitialLoading,
} from "@/lib/trades/tradesListV2LoadLifecycle"

export const TRADES_LIST_V2_PAGE_SIZE = 40

export type UseTradesListV2Input = {
  userId: string | null | undefined
  enabled: boolean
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
  const advancedFiltersKey = tradesListV2AdvancedFiltersKey(input.advancedFilters)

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
      advancedFiltersKey,
      input.advancedFilters,
    ]
  )

  const queryKey = useMemo(() => {
    if (!input.userId) return ""
    return tradesListV2QueryCacheKey(input.userId, baseArgs)
  }, [input.userId, baseArgs])

  const invalidationEpoch = useSyncExternalStore(
    subscribeTradesListV2Invalidation,
    tradesListV2InvalidationEpoch,
    () => 0
  )

  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [fetching, setFetching] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [cursor, setCursor] = useState<string | null>(null)
  const [settledQueryKey, setSettledQueryKey] = useState<string | null>(null)

  const generationRef = useRef(0)
  const cursorRef = useRef<string | null>(null)
  const rowsRef = useRef(rows)
  rowsRef.current = rows
  const inputRef = useRef(input)
  inputRef.current = input
  const queryKeyRef = useRef(queryKey)
  queryKeyRef.current = queryKey

  const initialLoading = resolveTradesListV2InitialLoading({
    activeQueryKey: queryKey,
    settledQueryKey,
    fetching,
  })

  const persistSessionCache = useCallback(
    (key: string, nextRows: Record<string, unknown>[]) => {
      setTradesListV2SessionCache(key, {
        rows: nextRows,
        hasMore: Boolean(cursorRef.current),
        cursor: cursorRef.current,
      })
    },
    []
  )

  const fetchPage = useCallback(async (mode: "reset" | "more", requestGen: number) => {
    const current = inputRef.current
    const key = queryKeyRef.current
    if (!current.enabled || !current.userId || !key) return

    const useCursor = mode === "more" ? cursorRef.current : null
    const args = {
      ...buildTradesListV2RpcArgs({
        limit: TRADES_LIST_V2_PAGE_SIZE,
        cursor: useCursor,
        accountFilter: current.accountFilter,
        accountTypeFilter: current.accountTypeFilter,
        showPublicOnly: current.showPublicOnly,
        timeframe: current.timeframe,
        customRangeStart: current.customRangeStart,
        customRangeEnd: current.customRangeEnd,
        selectedDate: current.selectedDate,
        resultFilter: current.resultFilter,
        sortBy: current.sortBy,
        searchQuery: current.searchQuery,
        advancedFilters: current.advancedFilters,
      }),
    }

    const payload = await loadTradesListBootstrapV2(supabase, args)
    if (generationRef.current !== requestGen) return

    const mapped = payload.data.trades.map(mapOwnerJournalSummaryWireToTradeRow)
    let mergedRows = mapped
    if (mode === "reset") {
      mergedRows = mapped
      setRows(mapped)
    } else {
      const prev = rowsRef.current
      const seen = new Set(prev.map((r) => String(r.id)))
      mergedRows = [...prev]
      for (const row of mapped) {
        const id = String(row.id)
        if (!seen.has(id)) {
          seen.add(id)
          mergedRows.push(row)
        }
      }
      setRows(mergedRows)
    }

    const next = payload.data.page_meta.has_more
      ? payload.data.next_cursor ?? null
      : null
    cursorRef.current = next
    setCursor(next)
    setHasMore(Boolean(next))
    rowsRef.current = mergedRows

    if (mode === "reset" && !next && !current.fetchAllPages) {
      persistSessionCache(key, mergedRows)
    }
  }, [persistSessionCache])

  const fetchPageRef = useRef(fetchPage)
  fetchPageRef.current = fetchPage

  useEffect(() => {
    if (!input.enabled || !input.userId || !queryKey) {
      setRows([])
      setError(null)
      setHasMore(false)
      setSettledQueryKey(null)
      setFetching(false)
      cursorRef.current = null
      setCursor(null)
      return
    }

    const cached = getTradesListV2SessionCache(queryKey)
    const applied = applyTradesListV2SessionCache(queryKey, cached)
    const hadCache = Boolean(cached)

    if (hadCache) {
      setRows(applied.rows)
      setHasMore(applied.hasMore)
      cursorRef.current = applied.cursor
      setCursor(applied.cursor)
      setSettledQueryKey(applied.settledQueryKey)
      rowsRef.current = applied.rows
    } else {
      cursorRef.current = null
      setCursor(null)
      setRows([])
      setSettledQueryKey(null)
      rowsRef.current = []
    }

    const gen = ++generationRef.current
    setFetching(true)
    setError(null)

    void (async () => {
      try {
        await fetchPageRef.current("reset", gen)
        if (inputRef.current.fetchAllPages) {
          let guard = 0
          while (cursorRef.current && generationRef.current === gen && guard < 200) {
            guard += 1
            await fetchPageRef.current("more", gen)
          }
        }
        if (generationRef.current === gen) {
          setSettledQueryKey(queryKey)
          persistSessionCache(queryKey, rowsRef.current)
        }
      } catch (err) {
        if (generationRef.current !== gen) return
        setError(err instanceof Error ? err.message : "Trades list failed")
        if (!hadCache) {
          setRows([])
          setHasMore(false)
          rowsRef.current = []
        }
      } finally {
        if (generationRef.current === gen) setFetching(false)
      }
    })()
  }, [queryKey, input.enabled, input.userId, input.fetchAllPages, invalidationEpoch, persistSessionCache])

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || fetching) return
    const gen = generationRef.current
    setLoadingMore(true)
    try {
      await fetchPage("more", gen)
      persistSessionCache(queryKeyRef.current, rowsRef.current)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load more failed")
    } finally {
      setLoadingMore(false)
    }
  }, [fetchPage, fetching, hasMore, loadingMore, persistSessionCache])

  const refresh = useCallback(async () => {
    const current = inputRef.current
    const key = queryKeyRef.current
    if (!current.enabled || !current.userId || !key) return
    const gen = ++generationRef.current
    setFetching(true)
    setError(null)
    try {
      await fetchPage("reset", gen)
      if (current.fetchAllPages) {
        let guard = 0
        while (cursorRef.current && generationRef.current === gen && guard < 200) {
          guard += 1
          await fetchPage("more", gen)
        }
      }
      setSettledQueryKey(key)
      persistSessionCache(key, rowsRef.current)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refresh failed")
    } finally {
      setFetching(false)
    }
  }, [fetchPage, persistSessionCache])

  return {
    trades: rows,
    loading: fetching,
    initialLoading,
    loadingMore,
    error,
    hasMore,
    hasSettledLoad: settledQueryKey === queryKey && queryKey !== "",
    settledQueryKey,
    queryKey,
    loadMore,
    refresh,
    v2Active: input.enabled,
  }
}