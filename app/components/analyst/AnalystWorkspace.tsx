"use client"

import { ChevronRight, Sparkles } from "lucide-react"
import { type ReactNode } from "react"
import AnalystMessageThread, {
  type AnalystChatMessage,
} from "./AnalystMessageThread"
import AnalystTradeContextCard from "./AnalystTradeContextCard"
import { type AnalystTradeRow } from "@/lib/analyst/analystDisplay"
import { ANALYST_CONVERSATION_STARTERS } from "@/lib/analyst/analystSuggestedPrompts"

type AnalystWorkspaceProps = {
  selectedTrade: AnalystTradeRow | null
  tradePanelExpanded: boolean
  setTradePanelExpanded: (expanded: boolean | ((v: boolean) => boolean)) => void
  messages: AnalystChatMessage[]
  loading: boolean
  historyLoading?: boolean
  analysisInProgress: boolean
  input: string
  setInput: (value: string) => void
  onRunAnalysis: () => void
  onSendMessage: (text?: string) => void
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
  historyLoading = false,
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

  const hasThread = messages.length > 0
  const showWelcome =
    !hasThread && !loading && !historyLoading && !analysisInProgress
  const showInitialAnalyze =
    showWelcome && !selectedTrade.ai_feedback?.trim()

  async function sendDraft() {
    const trimmed = input.trim()
    if (!trimmed || loading || historyLoading || analysisInProgress) return
    onSendMessage(trimmed)
  }

  return (
    <div className="tt-analyst-v2-main-inner tt-analyst-v2-chat-shell">
      {showContextCard ? (
        <AnalystTradeContextCard
          trade={selectedTrade}
          expanded={tradePanelExpanded}
          onToggle={() => setTradePanelExpanded((v) => !v)}
          screenshotUrl={screenshotUrl}
        />
      ) : null}

      <div className="tt-analyst-v2-chat-column">
      <div
        className={`tt-analyst-v2-chat-scroll${
          showWelcome ? " tt-analyst-v2-chat-scroll--welcome" : ""
        }${hasThread ? " tt-analyst-v2-chat-scroll--thread" : ""}`}
      >
        {historyLoading ? (
          <p className="text-sm text-[color:var(--tt-text-muted)]">
            Loading conversation…
          </p>
        ) : null}

        {showWelcome ? (
          <div className="tt-analyst-v2-welcome">
            <span className="tt-analyst-v2-welcome-icon" aria-hidden>
              <Sparkles className="h-6 w-6" strokeWidth={1.75} />
            </span>
            <p className="tt-analyst-v2-welcome-title">Trade AI conversation</p>
            <p className="tt-analyst-v2-welcome-body">
              Ask about execution, risk, psychology, or request a full trade review.
              Your journal fields and screenshot are included in every turn.
            </p>

            {showInitialAnalyze ? (
              <button
                type="button"
                className="tt-analyst-v2-btn-primary tt-analyst-v2-welcome-analyze"
                onClick={onRunAnalysis}
                disabled={loading || analysisInProgress}
              >
                {analysisInProgress ? "Analyzing…" : "Analyze trade"}
              </button>
            ) : null}

            <div className="tt-analyst-v2-starter-block">
              <p className="tt-analyst-v2-sidebar-kicker">Suggested questions</p>
              <ul className="tt-analyst-v2-starter-grid">
                {ANALYST_CONVERSATION_STARTERS.map((starter) => (
                  <li key={starter.id}>
                    <button
                      type="button"
                      className="tt-analyst-v2-starter"
                      disabled={loading || analysisInProgress}
                      onClick={() => onSendMessage(starter.prompt)}
                    >
                      <span className="min-w-0 flex-1 text-left">
                        {starter.title}
                      </span>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-[color:var(--tt-text-muted)]"
                        aria-hidden
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}

        <AnalystMessageThread messages={messages} loading={loading} />
      </div>

      <div className="tt-analyst-v2-composer">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about this trade…"
          rows={2}
          className="tt-analyst-v2-textarea"
          disabled={loading || historyLoading || analysisInProgress}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault()
              void sendDraft()
            }
          }}
        />
        <button
          type="button"
          className="tt-analyst-v2-btn-primary tt-analyst-v2-send"
          onClick={() => void sendDraft()}
          disabled={
            loading ||
            historyLoading ||
            analysisInProgress ||
            !input.trim()
          }
        >
          Send
        </button>
      </div>
      </div>
    </div>
  )
}