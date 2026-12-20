"use client"

import { useEffect, useRef } from "react"
import AnalystProse from "./AnalystProse"

export type AnalystChatMessage = {
  role: "user" | "assistant"
  content: string
  id?: string
}

type AnalystMessageThreadProps = {
  messages: AnalystChatMessage[]
  loading: boolean
}

export default function AnalystMessageThread({
  messages,
  loading,
}: AnalystMessageThreadProps) {
  const endRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (messages.length === 0 && !loading) return
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [messages, loading])

  if (messages.length === 0 && !loading) return null

  return (
    <div className="tt-analyst-v2-thread-messages" data-tt-analyst-thread>
      {messages.map((msg, i) =>
        msg.role === "user" ? (
          <div
            key={msg.id ?? `u-${i}`}
            className="tt-analyst-v2-bubble-user"
          >
            {msg.content}
          </div>
        ) : (
          <div
            key={msg.id ?? `a-${i}`}
            className="tt-analyst-v2-bubble-assistant"
          >
            <AnalystProse text={msg.content} />
          </div>
        )
      )}
      {loading ? (
        <p className="text-sm text-[color:var(--tt-text-muted)]">Thinking…</p>
      ) : null}
      <div ref={endRef} className="h-px shrink-0" aria-hidden />
    </div>
  )
}