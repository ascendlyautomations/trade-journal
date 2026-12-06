import { fetchTradeCoachHistory } from "./tradeAnalysisHistory.ts"
import { mergeTradeAnalysisMessages } from "./tradeAnalysisHistoryMerge"
import type { AnalystChatMessage } from "@/app/components/analyst/AnalystMessageThread"

type Entry = {
  userId: string
  tradeId: string
  conversationId: string | null
  messages: AnalystChatMessage[]
  aiFeedback: string | null
  fetchedAt: number
}

const CACHE_TTL_MS = 60_000
const flights = new Map<string, Promise<Entry>>()
let store: Entry | null = null

function key(userId: string, tradeId: string): string {
  return `${userId}:${tradeId}`
}

export function clearTradeAnalysisHistoryCache(userId?: string): void {
  if (!userId) {
    store = null
    flights.clear()
    return
  }
  if (store?.userId === userId) store = null
  for (const flightKey of flights.keys()) {
    if (flightKey.startsWith(`${userId}:`)) flights.delete(flightKey)
  }
}

export function patchTradeAnalysisHistoryCache(input: {
  userId: string
  tradeId: string
  conversationId?: string | null
  messages: AnalystChatMessage[]
  aiFeedback?: string | null
}): void {
  store = {
    userId: input.userId,
    tradeId: input.tradeId,
    conversationId: input.conversationId ?? null,
    messages: input.messages,
    aiFeedback: input.aiFeedback ?? null,
    fetchedAt: Date.now(),
  }
}

export async function loadTradeAnalysisHistory(input: {
  userId: string
  tradeId: string
  aiFeedback?: string | null
  force?: boolean
}): Promise<{
  conversationId: string | null
  messages: AnalystChatMessage[]
}> {
  const userId = input.userId.trim()
  const tradeId = input.tradeId.trim()
  if (!userId || !tradeId) {
    return { conversationId: null, messages: [] }
  }

  if (
    !input.force &&
    store &&
    store.userId === userId &&
    store.tradeId === tradeId &&
    Date.now() - store.fetchedAt < CACHE_TTL_MS
  ) {
    return {
      conversationId: store.conversationId,
      messages: mergeTradeAnalysisMessages({
        coachMessages: store.messages,
        aiFeedback: input.aiFeedback ?? store.aiFeedback,
      }),
    }
  }

  const flightKey = key(userId, tradeId)
  let flight = flights.get(flightKey)
  if (!flight) {
    flight = (async () => {
      const remote = await fetchTradeCoachHistory(tradeId)
      const merged = mergeTradeAnalysisMessages({
        coachMessages: remote.messages,
        aiFeedback: input.aiFeedback ?? null,
      })
      return {
        userId,
        tradeId,
        conversationId: remote.conversationId,
        messages: remote.messages,
        aiFeedback: input.aiFeedback ?? null,
        fetchedAt: Date.now(),
      }
    })()
    flights.set(flightKey, flight)
  }

  try {
    const entry = await flight
    store = entry
    return {
      conversationId: entry.conversationId,
      messages: mergeTradeAnalysisMessages({
        coachMessages: entry.messages,
        aiFeedback: input.aiFeedback ?? entry.aiFeedback,
      }),
    }
  } finally {
    flights.delete(flightKey)
  }
}