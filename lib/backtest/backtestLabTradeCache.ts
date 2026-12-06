import { selectBacktestTrades } from "@/lib/backtestLabFilters"
import { rpcTradesOwnerRows } from "@/lib/tradeOwnerRead"
import type { SupabaseClient } from "@supabase/supabase-js"

type Entry = {
  userId: string
  rows: Record<string, unknown>[]
  fetchedAt: number
}

const CACHE_TTL_MS = 60_000
const flights = new Map<string, Promise<Entry>>()
let store: Entry | null = null

function key(userId: string): string {
  return userId.trim()
}

export function clearBacktestLabTradeCache(userId?: string): void {
  if (!userId) {
    store = null
    flights.clear()
    return
  }
  if (store?.userId === userId) store = null
  const prefix = `${userId}:`
  for (const flightKey of flights.keys()) {
    if (flightKey.startsWith(prefix)) flights.delete(flightKey)
  }
}

export async function loadBacktestLabOwnerTrades(input: {
  client: SupabaseClient
  userId: string
  force?: boolean
}): Promise<{
  rows: Record<string, unknown>[]
  backtestRows: Record<string, unknown>[]
  error?: string
}> {
  const userId = input.userId.trim()
  if (!userId) {
    return { rows: [], backtestRows: [] }
  }

  if (
    !input.force &&
    store &&
    store.userId === userId &&
    Date.now() - store.fetchedAt < CACHE_TTL_MS
  ) {
    const backtestRows = selectBacktestTrades(store.rows)
    return { rows: store.rows, backtestRows }
  }

  const flightKey = key(userId)
  let flight = flights.get(flightKey)
  if (!flight) {
    flight = (async () => {
      const { rows, error } = await rpcTradesOwnerRows(input.client)
      if (error) throw error
      return {
        userId,
        rows,
        fetchedAt: Date.now(),
      }
    })()
    flights.set(flightKey, flight)
  }

  try {
    const entry = await flight
    store = entry
    return {
      rows: entry.rows,
      backtestRows: selectBacktestTrades(entry.rows),
    }
  } catch (e) {
    return {
      rows: [],
      backtestRows: [],
      error: e instanceof Error ? e.message : "load_failed",
    }
  } finally {
    flights.delete(flightKey)
  }
}

export function patchBacktestLabTradeCache(input: {
  userId: string
  rows: Record<string, unknown>[]
}): void {
  store = {
    userId: input.userId.trim(),
    rows: input.rows,
    fetchedAt: Date.now(),
  }
}