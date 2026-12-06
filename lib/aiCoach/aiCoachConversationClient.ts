import { supabaseBearerHeaders } from "@/lib/supabaseBearerFetch"

export type AiCoachInboxRow = {
  id: string
  kind: string | null
  trade_id: string | null
  title: string | null
  scope_label: string | null
  scope?: { fingerprint?: string; factsHash?: string } | null
  last_message_preview: string | null
  last_message_at: string | null
}

export type AiCoachWireMessage = {
  id: string
  role: "user" | "assistant"
  content: string
  promptKey?: string | null
  createdAt?: string
}

const DEFAULT_INBOX_LIMIT = 50

export async function fetchAiCoachInbox(
  limit = DEFAULT_INBOX_LIMIT
): Promise<{ rows: AiCoachInboxRow[]; error?: string }> {
  const headers = await supabaseBearerHeaders()
  const res = await fetch(
    `/api/ai/conversations/inbox?limit=${encodeURIComponent(String(limit))}`,
    { headers }
  )
  if (res.status === 401) return { rows: [], error: "unauthorized" }
  if (!res.ok) return { rows: [], error: `http_${res.status}` }
  const data = (await res.json()) as { conversations?: AiCoachInboxRow[] }
  return { rows: data.conversations ?? [] }
}

export async function fetchAiCoachConversationMessages(
  conversationId: string
): Promise<{
  messages: AiCoachWireMessage[]
  conversation: Record<string, unknown> | null
  error?: string
}> {
  const id = conversationId.trim()
  if (!id) return { messages: [], conversation: null }
  const headers = await supabaseBearerHeaders()
  const res = await fetch(
    `/api/ai/conversations/${encodeURIComponent(id)}/messages`,
    { headers }
  )
  if (res.status === 404) {
    return { messages: [], conversation: null, error: "not_found" }
  }
  if (!res.ok) {
    return { messages: [], conversation: null, error: `http_${res.status}` }
  }
  const data = (await res.json()) as {
    conversation?: Record<string, unknown>
    messages?: AiCoachWireMessage[]
  }
  const messages = (data.messages ?? []).filter(
    (m): m is AiCoachWireMessage =>
      m != null &&
      (m.role === "user" || m.role === "assistant") &&
      typeof m.content === "string"
  )
  return {
    messages,
    conversation: data.conversation ?? null,
  }
}

export async function deleteAiCoachConversation(
  conversationId: string
): Promise<{ ok: boolean; error?: string }> {
  const headers = await supabaseBearerHeaders()
  const res = await fetch(
    `/api/ai/conversations/${encodeURIComponent(conversationId)}`,
    { method: "DELETE", headers }
  )
  if (res.status === 404) return { ok: false, error: "not_found" }
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    return { ok: false, error: data.error ?? `http_${res.status}` }
  }
  return { ok: true }
}

/** Latest psychology coach thread for the same facts fingerprint (bounded inbox scan). */
export async function findPsychologyConversationByFactsHash(
  factsHash: string
): Promise<AiCoachInboxRow | null> {
  const hash = factsHash.trim()
  if (!hash) return null
  const { rows } = await fetchAiCoachInbox(DEFAULT_INBOX_LIMIT)
  return (
    rows.find((row) => {
      if (row.kind !== "psychology") return false
      const fp = row.scope?.fingerprint ?? row.scope?.factsHash
      return fp === hash
    }) ?? null
  )
}