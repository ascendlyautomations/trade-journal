import {
  openAiAnalystModel,
  openAiApiKey,
  getOpenAiClient,
} from "@/lib/server/openAiRouteSupport"
import { normalizeAICoachProseResponse } from "@/lib/normalizeAIGeneratedText"
import type { OpenAiTurnMessage } from "@/lib/server/ai/aiOpenAiTurn"
import { runTradeAiCompletion } from "@/lib/server/ai/aiOpenAiTurn"
import type { TradingIntelligenceBundle } from "@/lib/server/ai/tradingIntelligence/types"
import {
  COACH_COMPUTE_TRADING_ANALYTICS_TOOL,
  runComputeTradingAnalyticsTool,
} from "@/lib/server/ai/tradingIntelligence/dynamicAnalytics/coachAnalyticsTool"
import { MAX_TOOL_CALLS_PER_TURN, MAX_TOOL_ROUNDS } from "@/lib/server/ai/tradingIntelligence/dynamicAnalytics/registry"
import type { ChatCompletionMessageParam, ChatCompletionToolMessageParam } from "openai/resources/chat/completions"
import { resolveCoachReplyAfterAnalyticsTools } from "@/lib/server/ai/coachAnalyticsReply"

const FINAL_SYNTHESIS_NUDGE = `Answer the trader using the compute_trading_analytics tool results already in this thread.
Do not call tools again. Cite trade counts, rates, and limitations from those results only.`

function synthesizeReplyFromToolTranscript(
  messages: ChatCompletionMessageParam[]
): string | null {
  const toolBodies = messages
    .filter((m): m is ChatCompletionToolMessageParam => m.role === "tool")
    .map((m) => (typeof m.content === "string" ? m.content.trim() : ""))
    .filter(Boolean)
  if (toolBodies.length === 0) return null
  const excerpt = toolBodies.join("\n\n---\n\n").slice(0, 8000)
  return (
    "Here is what the scoped analytics show for your question (authoritative server results):\n\n" +
    excerpt +
    "\n\nThese figures come from your full locked scope. Sample sizes and limitations in the tool output still apply."
  )
}

export type CoachCompletionUsage = {
  model: string
  /** Tokens counted for a single user-facing coach reply (excludes internal tool rounds). */
  promptTokens: number | null
  completionTokens: number | null
  totalTokens: number | null
  /** Full OpenAI usage including tool rounds (telemetry only). */
  rawPromptTokens: number | null
  rawCompletionTokens: number | null
  rawTotalTokens: number | null
}

export async function runCoachCompletionWithAnalytics(input: {
  systemPrompt: string
  primaryUserPrompt: string
  primaryImages?: { kind: "image_url"; url: string }[]
  priorMessages?: OpenAiTurnMessage[]
  bundle?: TradingIntelligenceBundle | null
  maxContextChars?: number
}): Promise<{
  reply: string
  usage: CoachCompletionUsage
  toolCallsUsed: number
}> {
  const emptyUsage = (model: string): CoachCompletionUsage => ({
    model,
    promptTokens: null,
    completionTokens: null,
    totalTokens: null,
    rawPromptTokens: null,
    rawCompletionTokens: null,
    rawTotalTokens: null,
  })

  if (!input.bundle || !openAiApiKey()) {
    const base = await runTradeAiCompletion(input)
    return {
      ...base,
      usage: {
        ...base.usage,
        rawPromptTokens: base.usage.promptTokens,
        rawCompletionTokens: base.usage.completionTokens,
        rawTotalTokens: base.usage.totalTokens,
      },
      toolCallsUsed: 0,
    }
  }

  const openai = getOpenAiClient()
  if (!openai) {
    const base = await runTradeAiCompletion(input)
    return {
      ...base,
      usage: {
        ...base.usage,
        rawPromptTokens: base.usage.promptTokens,
        rawCompletionTokens: base.usage.completionTokens,
        rawTotalTokens: base.usage.totalTokens,
      },
      toolCallsUsed: 0,
    }
  }

  const model = openAiAnalystModel()
  const maxChars = input.maxContextChars ?? 120_000
  let prior = input.priorMessages ?? []

  const primaryUrls = (input.primaryImages ?? [])
    .map((p) => p.url)
    .filter((u) => u.startsWith("http"))

  const trimPrior = () => {
    while (
      prior.length > 2 &&
      input.primaryUserPrompt.length +
        prior.reduce((s, m) => s + m.content.length, 0) >
        maxChars
    ) {
      prior = prior.slice(2)
    }
  }
  trimPrior()

  const history: ChatCompletionMessageParam[] = prior.map((m) => {
    if (m.role === "assistant") {
      return { role: "assistant", content: m.content }
    }
    return { role: "user", content: m.content }
  })

  const messages: ChatCompletionMessageParam[] = [
    { role: "system", content: input.systemPrompt },
    {
      role: "user",
      content:
        primaryUrls.length > 0
          ? [
              { type: "text", text: input.primaryUserPrompt },
              ...primaryUrls.map((url) => ({
                type: "image_url" as const,
                image_url: { url },
              })),
            ]
          : input.primaryUserPrompt,
    },
    ...history,
  ]

  let toolCallsUsed = 0
  let rawPrompt = 0
  let rawCompletion = 0

  /** gpt-6-luna rejects function tools on chat/completions unless reasoning is disabled. */
  const reasoningForTools = { reasoning_effort: "none" as const }

  const runToolsRound = async () => {
    const response = await openai.chat.completions.create({
      model,
      messages,
      tools: [COACH_COMPUTE_TRADING_ANALYTICS_TOOL],
      tool_choice: "auto",
      ...reasoningForTools,
    })
    rawPrompt += response.usage?.prompt_tokens ?? 0
    rawCompletion += response.usage?.completion_tokens ?? 0
    return response
  }

  const runFinalRound = async () => {
    const response = await openai.chat.completions.create({
      model,
      messages,
      tool_choice: "none",
      ...reasoningForTools,
    })
    const billablePrompt = response.usage?.prompt_tokens ?? 0
    const billableCompletion = response.usage?.completion_tokens ?? 0
    rawPrompt += billablePrompt
    rawCompletion += billableCompletion
    return { response, billablePrompt, billableCompletion }
  }

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const response = await runToolsRound()
    const choice = response.choices[0]?.message
    if (!choice) break

    const toolCalls = choice.tool_calls ?? []
    if (toolCalls.length === 0) {
      const raw = choice.content
      const reply = normalizeAICoachProseResponse(raw) ?? raw?.trim()
      if (!reply) {
        throw Object.assign(new Error("empty_model_response"), {
          code: "empty_model_response",
        })
      }
      return {
        reply,
        usage: {
          model,
          promptTokens: response.usage?.prompt_tokens ?? null,
          completionTokens: response.usage?.completion_tokens ?? null,
          totalTokens: response.usage?.total_tokens ?? null,
          rawPromptTokens: rawPrompt,
          rawCompletionTokens: rawCompletion,
          rawTotalTokens: rawPrompt + rawCompletion,
        },
        toolCallsUsed,
      }
    }

    messages.push({
      role: "assistant",
      content: choice.content ?? "",
      tool_calls: toolCalls,
    })

    const capped = toolCalls.slice(0, MAX_TOOL_CALLS_PER_TURN)
    for (const call of capped) {
      if (call.type !== "function" || call.function.name !== "compute_trading_analytics") {
        const skip: ChatCompletionToolMessageParam = {
          role: "tool",
          tool_call_id: call.id,
          content: "Unsupported tool.",
        }
        messages.push(skip)
        continue
      }
      toolCallsUsed += 1
      const output = runComputeTradingAnalyticsTool(
        input.bundle,
        call.function.arguments ?? "{}"
      )
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: output.slice(0, 12_000),
      })
    }
  }

  if (toolCallsUsed > 0) {
    messages.push({ role: "user", content: FINAL_SYNTHESIS_NUDGE })
    const { response, billablePrompt, billableCompletion } = await runFinalRound()
    const raw = response.choices[0]?.message?.content
    const transcript = synthesizeReplyFromToolTranscript(messages)
    const reply = resolveCoachReplyAfterAnalyticsTools({
      toolCallsUsed,
      modelReply: raw,
      transcriptReply: transcript,
    })
    const usedTranscriptOnly = !raw?.trim() && Boolean(transcript?.trim())
    return {
      reply,
      usage: {
        model,
        promptTokens: usedTranscriptOnly ? 0 : billablePrompt,
        completionTokens: usedTranscriptOnly ? 0 : billableCompletion,
        totalTokens: usedTranscriptOnly
          ? 0
          : billablePrompt + billableCompletion,
        rawPromptTokens: rawPrompt,
        rawCompletionTokens: rawCompletion,
        rawTotalTokens: rawPrompt + rawCompletion,
      },
      toolCallsUsed,
    }
  }

  const fallback = await runTradeAiCompletion(input)
  return {
    ...fallback,
    usage: {
      ...fallback.usage,
      rawPromptTokens: (fallback.usage.promptTokens ?? 0) + rawPrompt,
      rawCompletionTokens:
        (fallback.usage.completionTokens ?? 0) + rawCompletion,
      rawTotalTokens:
        (fallback.usage.totalTokens ?? 0) + rawPrompt + rawCompletion,
    },
    toolCallsUsed,
  }
}