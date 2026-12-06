"use client"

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
  if (messages.length === 0 && !loading) return null

  return (
    <div className="tt-analyst-v2-thread" data-tt-analyst-thread>
      {messages.map((msg, i) =>
        msg.role === "user" ? (
          <div key={`u-${i}`} className="tt-analyst-v2-bubble-user">
            {msg.content}
          </div>
        ) : (
          <div key={`a-${i}`} className="tt-analyst-v2-bubble-assistant">
            <AnalystProse text={msg.content} />
          </div>
        )
      )}
      {loading ? (
        <p className="text-sm text-[color:var(--tt-text-muted)]">Thinking…</p>
      ) : null}
    </div>
  )
}