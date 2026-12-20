import { supabaseBearerHeaders } from "@/lib/supabaseBearerFetch"
import type { AnalystChatMessage } from "@/app/components/analyst/AnalystMessageThread"
import { ANALYST_INITIAL_ANALYSIS_PROMPT } from "@/lib/analyst/analystSuggestedPrompts"

export async function openTradeCoachConversation(
  tradeId: string
): Promise<{ conversationId: string | null; error?: string }> {
  const headers = await supabaseBearerHeaders()
  const res = await fetch("/api/ai/conversations/create", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ kind: "trade", tradeId }),
  })
  const data = (await res.json()) as { conversationId?: string; error?: string }
  if (!res.ok) {
    return { conversationId: null, error: data.error ?? `http_${res.status}` }
  }
  return {
    conversationId: data.conversationId ? String(data.conversationId) : null,
  }
}

export async function persistAnalystCoachTurn(input: {
  conversationId: string
  userMessage: { id: string; displayContent: string }
  assistantMessage: { id: string; content: string }
}): Promise<{ ok: boolean; persistError?: string }> {
  const headers = await supabaseBearerHeaders()
  const res = await fetch("/api/ai/persist-turn", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({
      conversationId: input.conversationId,
      userMessage: {
        id: input.userMessage.id,
        displayContent: input.userMessage.displayContent,
        openaiContent: input.userMessage.displayContent,
      },
      assistantMessage: {
        id: input.assistantMessage.id,
        content: input.assistantMessage.content,
      },
    }),
  })
  const data = (await res.json()) as { error?: string; persistError?: string }
  if (!res.ok) {
    return { ok: false, persistError: data.error ?? data.persistError }
  }
  return { ok: true }
}

/** Reconcile ai_coach history after analyze-trade (no second OpenAI call). */
export async function reconcileAnalystPersistence(input: {
  tradeId: string
  conversationId: string | null
  thread: AnalystChatMessage[]
  assistantReply: string
}): Promise<string | null> {
  let conversationId = input.conversationId
  if (!conversationId) {
    const opened = await openTradeCoachConversation(input.tradeId)
    conversationId = opened.conversationId
    if (!conversationId) return null
  }

  const userTurns = input.thread.filter((m) => m.role === "user")
  const lastUser = userTurns[userTurns.length - 1]
  const userMessage = {
    id: lastUser?.id ?? crypto.randomUUID(),
    displayContent:
      lastUser?.content?.trim() ||
      (input.thread.length === 0
        ? ANALYST_INITIAL_ANALYSIS_PROMPT
        : "Follow-up question"),
  }

  const assistantMessage = {
    id: crypto.randomUUID(),
    content: input.assistantReply,
  }

  const result = await persistAnalystCoachTurn({
    conversationId,
    userMessage,
    assistantMessage,
  })
  return result.ok ? conversationId : conversationId
}