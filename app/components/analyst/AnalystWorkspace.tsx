"use client"

import { type ReactNode } from "react"
import AnalystMessageThread, {
  type AnalystChatMessage,
} from "./AnalystMessageThread"
import AnalystTradeContextCard from "./AnalystTradeContextCard"
import { type AnalystTradeRow } from "@/lib/analyst/analystDisplay"

type AnalystWorkspaceProps = {
  selectedTrade: AnalystTradeRow | null
  tradePanelExpanded: boolean
  setTradePanelExpanded: (expanded: boolean | ((v: boolean) => boolean)) => void
  messages: AnalystChatMessage[]
  loading: boolean
  analysisInProgress: boolean
  input: string
  setInput: (value: string) => void
  onRunAnalysis: () => void
  onSendMessage: () => void
  screenshotUrl: string | null
  showContextCard?: boolean
  emptyState?: ReactNode
}

export default function AnalystWorkspace({
  selectedTrade,
  tradePanelExpanded,
  setTradePanelExpanded,
  messages,
  loading,
  analysisInProgress,
  input,
  setInput,
  onRunAnalysis,
  onSendMessage,
  screenshotUrl,
  showContextCard = true,
  emptyState,
}: AnalystWorkspaceProps) {
  if (!selectedTrade) {
    return (
      <div className="tt-analyst-v2-empty-main">
        {emptyState ?? "Select a trade from your journal to review it with AI."}
      </div>
    )
  }

  const hasSavedAnalysis = Boolean(selectedTrade.ai_feedback)
  const showReady =
    !hasSavedAnalysis && messages.length === 0 && !analysisInProgress
  const showComposer = messages.length > 0

  return (
    <div className="tt-analyst-v2-main-inner">
      {showContextCard ? (
        <AnalystTradeContextCard
          trade={selectedTrade}
          expanded={tradePanelExpanded}
          onToggle={() => setTradePanelExpanded((v) => !v)}
          screenshotUrl={screenshotUrl}
        />
      ) : null}

      {showReady ? (
        <div className="tt-analyst-v2-ready" data-tt-analyst-ready-card>
          <p className="text-sm font-medium text-[color:var(--tt-text-secondary)]">
            Ready for analysis
          </p>
          <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">
            Uses your trade journal, screenshot when available, and usage limits.
          </p>
          <button
            type="button"
            className="tt-analyst-v2-btn-primary mt-3"
            onClick={onRunAnalysis}
            disabled={loading || analysisInProgress}
          >
            {analysisInProgress ? "Analyzing…" : "Analyze trade"}
          </button>
        </div>
      ) : null}

      <AnalystMessageThread messages={messages} loading={loading} />

      {showComposer ? (
        <div className="tt-analyst-v2-composer">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about this trade…"
            className="tt-analyst-v2-input"
            disabled={loading}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                onSendMessage()
              }
            }}
          />
          <button
            type="button"
            className="tt-analyst-v2-btn-primary"
            onClick={onSendMessage}
            disabled={loading || !input.trim()}
          >
            Send
          </button>
        </div>
      ) : null}
    </div>
  )
}