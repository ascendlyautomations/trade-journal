"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { createAiCoachRequestGuard } from "@/lib/aiCoach/aiCoachRequestGuard"
import { supabaseBearerHeaders } from "@/lib/supabaseBearerFetch"
import type { PsychologyCoachFacts } from "@/lib/psychology/reports/types"
import { buildPsychologyCoachDeterministicSummary } from "@/lib/psychology/reports/coach"
import { normalizeAICoachProseResponse } from "@/lib/normalizeAIGeneratedText"
import { prepareCoachMarkdownForDisplay } from "@/lib/normalizeCoachMarkdownProse"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import type { PsychologyAnalyticsScopePrefs } from "@/lib/psychology/psychologyAnalyticsScopePrefs"
import { buildPsychologyCoachRequestScope } from "@/lib/psychology/buildPsychologyCoachRequestScope"

const PSYCHOLOGY_COACH_INTRO_TITLE = "Let's improve your trading psychology."
const PSYCHOLOGY_COACH_INTRO_BODY =
  "Discover how your mindset, emotions, and discipline impact your trading performance."

const PSYCHOLOGY_COACH_STARTERS = [
  "What is my biggest psychological weakness?",
  "Which habits are costing me the most money?",
  "How does stress affect my trading performance?",
  "How can I improve my trading discipline?",
  "Am I following my trading rules consistently?",
  "What should I focus on next session?",
] as const

type CoachMessage = { role: "user" | "assistant"; content: string; id?: string }

type PsychologyCoachChatProps = {
  facts: PsychologyCoachFacts
  scopePrefs: PsychologyAnalyticsScopePrefs
  copyGroups?: readonly CopyTradingGroup[]
  initialConversationId?: string | null
  initialMessages?: CoachMessage[]
  initialFactsSnapshot?: PsychologyCoachFacts | null
  variant?: "legacy" | "v2"
  showScopeHeader?: boolean
}

type CoachApiResponse = {
  reply?: string
  error?: string
  conversationId?: string | null
  assistantMessageId?: string | null
  persistError?: string | null
}

export default function PsychologyCoachChat({
  facts: initialFacts,
  scopePrefs,
  copyGroups = [],
  initialConversationId = null,
  initialMessages = [],
  initialFactsSnapshot = null,
  variant = "legacy",
  showScopeHeader = true,
}: PsychologyCoachChatProps) {
  const [facts, setFacts] = useState(initialFactsSnapshot ?? initialFacts)
  const deterministic = buildPsychologyCoachDeterministicSummary(facts).overview
  const [phase, setPhase] = useState<"idle" | "loading" | "ready" | "failed">(
    initialMessages.length > 0 ? "ready" : "ready"
  )
  const [conversationId, setConversationId] = useState<string | null>(
    initialConversationId
  )
  const [messages, setMessages] = useState<CoachMessage[]>(initialMessages)
  const [question, setQuestion] = useState("")
  const requestGuardRef = useRef(createAiCoachRequestGuard())

  useEffect(() => {
    requestGuardRef.current.beginConversation(initialConversationId)
  }, [initialConversationId])

  const callCoach = useCallback(
    async (
      thread: CoachMessage[],
      options?: {
        createConversation?: boolean
        userTurn?: { id: string; displayContent: string }
        assistantMessageId?: string
        guardConversationId?: string | null
        guardGeneration?: number
      }
    ) => {
      const convAtStart = options?.guardConversationId ?? conversationId
      const gen = options?.guardGeneration
      setPhase("loading")
      try {
        const headers = await supabaseBearerHeaders()
        const requestScope = buildPsychologyCoachRequestScope({
          prefs: scopePrefs,
          scopeLabel: facts.scope.label,
          copyGroups,
        })
        if (!requestScope.portfolioScope) {
          throw new Error(
            "Portfolio scope could not be resolved. Update Psychology analytics filters."
          )
        }
        const res = await fetch("/api/psychology-coach", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...headers },
          body: JSON.stringify({
            facts,
            portfolioScope: requestScope.portfolioScope,
            psychologyScopePrefs: requestScope.psychologyScopePrefs,
            copyGroupAccountIds: requestScope.copyGroupAccountIds,
            copyTradingAllAccountIds: requestScope.copyTradingAllAccountIds,
            mode: "followUp",
            messages: thread,
            conversationId: conversationId ?? undefined,
            createConversation:
              options?.createConversation ?? conversationId == null,
            assistantMessageId: options?.assistantMessageId,
            userMessage: options?.userTurn,
          }),
        })
        const data = (await res.json()) as CoachApiResponse
        if (
          gen != null &&
          !requestGuardRef.current.isCurrent(convAtStart, gen)
        ) {
          return null
        }
        if (!res.ok) {
          throw new Error(data.error ?? "Coach unavailable")
        }
        const reply = data.reply?.trim()
        if (!reply) throw new Error("Empty reply")
        if (data.conversationId) setConversationId(data.conversationId)
        return {
          reply: normalizeAICoachProseResponse(reply) ?? reply,
          assistantMessageId: data.assistantMessageId ?? undefined,
        }
      } catch {
        setPhase("failed")
        return null
      }
    },
    [conversationId, facts, scopePrefs, copyGroups]
  )

  function startNewConversation() {
    requestGuardRef.current.beginConversation(null)
    setConversationId(null)
    setMessages([])
    setFacts(initialFacts)
    setPhase("ready")
  }

  async function sendMessage(trimmed: string) {
    if (!trimmed || phase === "loading") return
    const convAtStart = conversationId
    const generation = requestGuardRef.current.beginConversation(convAtStart)
    const userId = crypto.randomUUID()
    const userMessage: CoachMessage = { role: "user", content: trimmed, id: userId }
    const nextThread = [...messages, userMessage]
    setMessages(nextThread)
    setQuestion("")
    const result = await callCoach(nextThread, {
      createConversation: conversationId == null,
      userTurn: { id: userId, displayContent: trimmed },
      assistantMessageId: crypto.randomUUID(),
      guardConversationId: convAtStart,
      guardGeneration: generation,
    })
    if (
      result &&
      !requestGuardRef.current.isCurrent(convAtStart, generation)
    ) {
      return
    }
    if (result) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: result.reply, id: result.assistantMessageId },
      ])
      setPhase("ready")
    } else {
      setMessages((prev) =>
        prev.length > 0 && prev[prev.length - 1]?.id === userId
          ? prev.slice(0, -1)
          : prev
      )
    }
  }

  async function sendFollowUp() {
    const trimmed = question.trim()
    if (!trimmed) return
    await sendMessage(trimmed)
  }

  const sendDisabled = !question.trim() || phase === "loading"
  const showsStarters = messages.length === 0 && phase !== "loading"

  const shellClass =
    variant === "v2"
      ? "tt-psych-coach-v2-card tt-psych-coach-v2-chat-shell"
      : "tt-psych-coach flex min-h-[60vh] flex-col rounded-xl border border-white/10 bg-white/5"

  return (
    <div className={shellClass} data-testid="psychologyCoach.view">
      {showScopeHeader ? (
        <div
          className={
            variant === "v2"
              ? "flex items-center justify-between gap-3 border-b border-[color:var(--tt-border-subtle)] px-3 py-2"
              : "flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3"
          }
        >
          <p
            className={
              variant === "v2"
                ? "text-xs text-[color:var(--tt-text-muted)]"
                : "text-xs text-gray-400"
            }
          >
            Scope:{" "}
            <span
              className={
                variant === "v2" ? "text-[color:var(--tt-text-secondary)]" : "text-gray-300"
              }
            >
              {facts.scope.label}
            </span>
          </p>
          <button
            type="button"
            onClick={startNewConversation}
            className={
              variant === "v2"
                ? "text-xs font-semibold text-[color:var(--tt-accent)]"
                : "text-xs font-medium text-blue-400 hover:text-blue-300"
            }
            disabled={phase === "loading"}
          >
            New conversation
          </button>
        </div>
      ) : (
        <div
          className={
            variant === "v2"
              ? "flex items-center justify-end border-b border-[color:var(--tt-border-subtle)] px-3 py-2"
              : "flex items-center justify-end border-b border-white/10 px-4 py-3"
          }
        >
          <button
            type="button"
            onClick={startNewConversation}
            className={
              variant === "v2"
                ? "text-xs font-semibold text-[color:var(--tt-accent)]"
                : "text-xs font-medium text-blue-400 hover:text-blue-300"
            }
            disabled={phase === "loading"}
          >
            New conversation
          </button>
        </div>
      )}

      <div
        className={
          variant === "v2"
            ? "tt-psych-coach-v2-chat-scroll space-y-3 p-3"
            : "flex-1 space-y-4 overflow-y-auto p-4"
        }
      >
        {showsStarters ? (
          <div className="space-y-3">
            <div>
              <p
                className={
                  variant === "v2"
                    ? "tt-psych-coach-v2-section-title"
                    : "text-base font-semibold text-white"
                }
              >
                {PSYCHOLOGY_COACH_INTRO_TITLE}
              </p>
              <p
                className={
                  variant === "v2"
                    ? "tt-psych-coach-v2-body mt-2"
                    : "mt-2 text-sm text-gray-400"
                }
              >
                {PSYCHOLOGY_COACH_INTRO_BODY}
              </p>
            </div>
            <div>
              <p className="tt-psych-coach-v2-kicker">Suggested questions</p>
              <ul className="mt-2 space-y-2">
                {PSYCHOLOGY_COACH_STARTERS.map((starter) => (
                  <li key={starter}>
                    <button
                      type="button"
                      onClick={() => void sendMessage(starter)}
                      disabled={false}
                      className={
                        variant === "v2"
                          ? "tt-psych-coach-v2-starter disabled:opacity-50"
                          : "w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-left text-sm text-gray-100 hover:bg-white/10 disabled:opacity-50"
                      }
                    >
                      {starter}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}

        {phase === "failed" && messages.length === 0 ? (
          <div
            className={
              variant === "v2"
                ? "tt-psych-coach-v2-card border-0 p-3 shadow-none"
                : "rounded-xl border border-white/10 bg-white/5 p-4"
            }
          >
            <p
              className={
                variant === "v2" ? "tt-psych-coach-v2-section-title" : "font-semibold text-white"
              }
            >
              Coach unavailable
            </p>
            <p
              className={
                variant === "v2"
                  ? "tt-psych-coach-v2-body mt-2"
                  : "mt-2 text-sm text-gray-400"
              }
            >
              {deterministic}
            </p>
          </div>
        ) : null}

        {messages.map((message, index) =>
          message.role === "assistant" ? (
            <CoachBubble
              key={message.id ?? `a-${index}`}
              text={message.content}
              variant={variant}
            />
          ) : (
            <UserBubble
              key={message.id ?? `u-${index}`}
              text={message.content}
              variant={variant}
            />
          )
        )}

        {phase === "loading" && messages.length > 0 ? (
          <p
            className={
              variant === "v2"
                ? "text-sm text-[color:var(--tt-text-muted)]"
                : "text-sm text-gray-400"
            }
          >
            Thinking…
          </p>
        ) : null}
      </div>

      <div className={variant === "v2" ? "tt-psych-coach-v2-composer" : "border-t border-white/10 p-4"}>
        <div className="flex gap-2">
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about your psychology patterns…"
            rows={2}
            className={
              variant === "v2"
                ? "tt-psych-coach-v2-textarea"
                : "min-h-[44px] flex-1 resize-none rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-white placeholder:text-gray-500"
            }
            disabled={phase === "loading"}
          />
          <button
            type="button"
            onClick={() => void sendFollowUp()}
            disabled={sendDisabled}
            className={
              variant === "v2"
                ? "tt-psych-coach-v2-send"
                : "self-end rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
            }
          >
            Send
          </button>
        </div>
      </div>
    </div>
  )
}

function CoachBubble({
  text,
  variant,
}: {
  text: string
  variant: "legacy" | "v2"
}) {
  const className =
    variant === "v2"
      ? "tt-psych-coach-v2-bubble-assistant"
      : "max-w-[95%] rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-gray-100"
  return (
    <div className={className}>
      <MarkdownLite text={text} variant={variant} />
    </div>
  )
}

function UserBubble({
  text,
  variant,
}: {
  text: string
  variant: "legacy" | "v2"
}) {
  const className =
    variant === "v2"
      ? "tt-psych-coach-v2-bubble-user"
      : "ml-auto max-w-[85%] rounded-xl bg-blue-600/20 px-4 py-3 text-sm text-blue-100"
  return <div className={className}>{text}</div>
}

function MarkdownLite({
  text,
  variant,
}: {
  text: string
  variant: "legacy" | "v2"
}) {
  const prepared = prepareCoachMarkdownForDisplay(text)
  const lines = prepared.split("\n")
  return (
    <div className="space-y-2">
      {lines.map((line, i) => {
        const trimmed = line.trim()
        if (trimmed.startsWith("## ")) {
          return (
            <p
              key={i}
              className={
                variant === "v2"
                  ? "font-semibold text-[color:var(--tt-text)]"
                  : "font-semibold text-white"
              }
            >
              {trimmed.slice(3)}
            </p>
          )
        }
        if (trimmed.startsWith("- ")) {
          return (
            <p
              key={i}
              className={
                variant === "v2"
                  ? "pl-2 text-[color:var(--tt-text-secondary)]"
                  : "pl-2 text-gray-300"
              }
            >
              • {trimmed.slice(2)}
            </p>
          )
        }
        if (!trimmed) return <br key={i} />
        return (
          <p
            key={i}
            className={
              variant === "v2" ? "text-[color:var(--tt-text-secondary)]" : "text-gray-200"
            }
          >
            {trimmed}
          </p>
        )
      })}
    </div>
  )
}