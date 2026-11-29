"use client"

import { useCallback, useState } from "react"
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

  const callCoach = useCallback(
    async (
      thread: CoachMessage[],
      options?: {
        createConversation?: boolean
        userTurn?: { id: string; displayContent: string }
        assistantMessageId?: string
      }
    ) => {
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
    setConversationId(null)
    setMessages([])
    setFacts(initialFacts)
    setPhase("ready")
  }

  async function sendMessage(trimmed: string) {
    if (!trimmed || phase === "loading") return
    const userId = crypto.randomUUID()
    const userMessage: CoachMessage = { role: "user", content: trimmed, id: userId }
    const nextThread = [...messages, userMessage]
    setMessages(nextThread)
    setQuestion("")
    const result = await callCoach(nextThread, {
      createConversation: conversationId == null,
      userTurn: { id: userId, displayContent: trimmed },
      assistantMessageId: crypto.randomUUID(),
    })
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

  return (
    <div
      className="tt-psych-coach flex min-h-[60vh] flex-col rounded-xl border border-white/10 bg-white/5"
      data-testid="psychologyCoach.view"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <p className="text-xs text-gray-400">
          Scope: <span className="text-gray-300">{facts.scope.label}</span>
        </p>
        <button
          type="button"
          onClick={startNewConversation}
          className="text-xs font-medium text-blue-400 hover:text-blue-300"
          disabled={phase === "loading"}
        >
          New conversation
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {showsStarters ? (
          <div className="space-y-4">
            <div>
              <p className="text-base font-semibold text-white">{PSYCHOLOGY_COACH_INTRO_TITLE}</p>
              <p className="mt-2 text-sm text-gray-400">{PSYCHOLOGY_COACH_INTRO_BODY}</p>
            </div>
            <div>
              <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">
                Suggested questions
              </p>
              <ul className="mt-2 space-y-2">
                {PSYCHOLOGY_COACH_STARTERS.map((starter) => (
                  <li key={starter}>
                    <button
                      type="button"
                      onClick={() => void sendMessage(starter)}
                      className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-left text-sm text-gray-100 hover:bg-white/10 disabled:opacity-50"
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
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="font-semibold text-white">Coach unavailable</p>
            <p className="mt-2 text-sm text-gray-400">{deterministic}</p>
          </div>
        ) : null}

        {messages.map((message, index) =>
          message.role === "assistant" ? (
            <CoachBubble key={message.id ?? `a-${index}`} text={message.content} />
          ) : (
            <UserBubble key={message.id ?? `u-${index}`} text={message.content} />
          )
        )}

        {phase === "loading" && messages.length > 0 ? (
          <p className="text-sm text-gray-400">Thinking…</p>
        ) : null}
      </div>

      <div className="border-t border-white/10 p-4">
        <div className="flex gap-2">
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about your psychology patterns…"
            rows={2}
            className="min-h-[44px] flex-1 resize-none rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-white placeholder:text-gray-500"
            disabled={phase === "loading"}
          />
          <button
            type="button"
            onClick={() => void sendFollowUp()}
            disabled={sendDisabled}
            className="self-end rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  )
}

function CoachBubble({ text }: { text: string }) {
  return (
    <div className="max-w-[95%] rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-gray-100">
      <MarkdownLite text={text} />
    </div>
  )
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="ml-auto max-w-[85%] rounded-xl bg-blue-600/20 px-4 py-3 text-sm text-blue-100">
      {text}
    </div>
  )
}

function MarkdownLite({ text }: { text: string }) {
  const prepared = prepareCoachMarkdownForDisplay(text)
  const lines = prepared.split("\n")
  return (
    <div className="space-y-2">
      {lines.map((line, i) => {
        const trimmed = line.trim()
        if (trimmed.startsWith("## ")) {
          return (
            <p key={i} className="font-semibold text-white">
              {trimmed.slice(3)}
            </p>
          )
        }
        if (trimmed.startsWith("- ")) {
          return (
            <p key={i} className="pl-2 text-gray-300">
              • {trimmed.slice(2)}
            </p>
          )
        }
        if (!trimmed) return <br key={i} />
        return (
          <p key={i} className="text-gray-200">
            {trimmed}
          </p>
        )
      })}
    </div>
  )
}