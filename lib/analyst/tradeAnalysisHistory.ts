import type { AnalystChatMessage } from "@/app/components/analyst/AnalystMessageThread"
import { supabaseBearerHeaders } from "@/lib/supabaseBearerFetch"
import { mergeTradeAnalysisMessages } from "./tradeAnalysisHistoryMerge"

export type TradeCoachWireMessage = {
  id?: string
  role?: string
  content?: string
  promptKey?: string | null
  createdAt?: string
}

type TradeCoachHistoryResponse = {
  conversation?: { id?: string } | null
  messages?: TradeCoachWireMessage[]
}

function mapWireMessage(row: TradeCoachWireMessage): AnalystChatMessage | null {
  const role = row.role === "user" || row.role === "assistant" ? row.role : null
  const content = typeof row.content === "string" ? row.content.trim() : ""
  if (!role || !content) return null
  return { role, content, id: row.id }
}

export { mergeTradeAnalysisMessages } from "./tradeAnalysisHistoryMerge"

export async function fetchTradeCoachHistory(
  tradeId: string
): Promise<{
  conversationId: string | null
  messages: AnalystChatMessage[]
  error?: string
}> {
  const id = tradeId.trim()
  if (!id) return { conversationId: null, messages: [] }

  try {
    const headers = await supabaseBearerHeaders()
    const res = await fetch(
      `/api/ai/conversations/trade/${encodeURIComponent(id)}/messages`,
      { headers, method: "GET" }
    )
    if (res.status === 401) {
      return { conversationId: null, messages: [], error: "unauthorized" }
    }
    if (!res.ok) {
      return {
        conversationId: null,
        messages: [],
        error: `http_${res.status}`,
      }
    }
    const data = (await res.json()) as TradeCoachHistoryResponse
    const conversationId = data.conversation?.id
      ? String(data.conversation.id)
      : null
    const messages = (data.messages ?? [])
      .map(mapWireMessage)
      .filter((m): m is AnalystChatMessage => m != null)
    return { conversationId, messages }
  } catch {
    return { conversationId: null, messages: [], error: "network" }
  }
}