"use client"

import { useEffect, useState } from "react"
import {
  fetchAiCoachConversationMessages,
  findPsychologyConversationByFactsHash,
} from "./aiCoachConversationClient"

export type PsychologyCoachRecoveredMessage = {
  role: "user" | "assistant"
  content: string
  id?: string
}

export function usePsychologyCoachRecovery(factsHash: string | undefined) {
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<PsychologyCoachRecoveredMessage[]>(
    []
  )
  const [loading, setLoading] = useState(Boolean(factsHash?.trim()))

  useEffect(() => {
    const hash = factsHash?.trim()
    if (!hash) {
      setConversationId(null)
      setMessages([])
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    void (async () => {
      const row = await findPsychologyConversationByFactsHash(hash)
      if (cancelled) return
      if (!row?.id) {
        setConversationId(null)
        setMessages([])
        setLoading(false)
        return
      }

      const detail = await fetchAiCoachConversationMessages(row.id)
      if (cancelled) return
      if (detail.error && detail.error !== "not_found") {
        setConversationId(null)
        setMessages([])
        setLoading(false)
        return
      }

      setConversationId(row.id)
      setMessages(
        detail.messages.map((m) => ({
          role: m.role,
          content: m.content,
          id: m.id,
        }))
      )
      setLoading(false)
    })()

    return () => {
      cancelled = true
    }
  }, [factsHash])

  return { conversationId, messages, loading }
}