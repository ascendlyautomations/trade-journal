import { NextResponse } from "next/server"
import { getRouteUserAuth, supabaseServiceRole } from "@/app/api/_lib/getRouteUser"
import {
  consumeDurableUserRateLimit,
  rateLimitExceededResponse,
} from "@/lib/server/durableUserRateLimit"
import { requireAIFeatureEntitlement } from "@/lib/server/requireAIFeatureEntitlement"
import { analyzeTradeFailureFromError } from "@/lib/server/openAiRouteSupport"
import { buildAuthoritativeTradeContext } from "@/lib/server/ai/aiTradeContextBuilder"
import { buildAuthoritativeTradeAnalysisPrompt } from "@/lib/server/ai/buildTradeAnalysisUserPrompt"
import {
  TRADE_AI_TURN_SYSTEM_PROMPT,
  buildTradeTurnUserDirective,
} from "@/lib/tradeAiCoachPrompt"
import { runCoachCompletionWithAnalytics } from "@/lib/server/ai/aiCoachCompletionWithAnalytics"
import { publicImageUrlFromStoragePath } from "@/lib/server/ai/aiOpenAiTurn"
import {
  appendTurnIdempotent,
  loadTradeConversationId,
  logAiUsageWithCoachTelemetry,
  openTradeConversation,
} from "@/lib/server/ai/aiConversationService"
import type { AiTurnUserMessageInput } from "@/lib/server/ai/aiConversationTypes"
import { parseAttachments } from "@/lib/server/ai/aiMessageAttachments"
import {
  buildAttachedTradesPromptSection,
  buildEnrichedCoachPriorMessages,
  resolveOpenAiImageUrls,
  tradeIdsFromAttachments,
  warmAuthoritativeTradeContextCache,
} from "@/lib/server/ai/aiCoachAttachmentResolver"
import { extractPriorUserTextFromWireMessages } from "@/lib/server/ai/tradingIntelligence/extractPriorUserText"

export const runtime = "nodejs"
export const maxDuration = 60

type TradeTurnBody = {
  tradeId?: string
  conversationId?: string | null
  userMessage?: {
    id?: string
    displayContent?: string
    openaiContent?: string
    promptKey?: string | null
    createdAt?: string | null
    attachments?: unknown[]
  }
  assistantMessageId?: string
  messages?: Array<{ role?: string; content?: string; attachments?: unknown }>
  persistOnly?: boolean
}

export async function POST(req: Request) {
  const { user, authError } = await getRouteUserAuth(req)
  if (!user) {
    return NextResponse.json(
      {
        error: "Unauthorized",
        reply: "Sign in to use Trade AI.",
        code: "unauthorized",
      },
      { status: 401 }
    )
  }

  let body: TradeTurnBody
  try {
    body = (await req.json()) as TradeTurnBody
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON", code: "invalid_json" },
      { status: 400 }
    )
  }

  const tradeId = body.tradeId?.trim()
  const userMsg = body.userMessage
  const userMessageId = userMsg?.id?.trim()
  const assistantMessageId = body.assistantMessageId?.trim()

  if (!tradeId || !userMessageId || !userMsg?.displayContent?.trim()) {
    return NextResponse.json(
      {
        error: "Missing trade or user message",
        code: "invalid_request",
      },
      { status: 400 }
    )
  }

  const entitlement = await requireAIFeatureEntitlement(user.id, {
    reply: "AI Analyst is a Pro feature.",
  })
  if (!entitlement.ok) {
    return entitlement.response
  }

  let conversationId =
    body.conversationId?.trim() ||
    (await loadTradeConversationId(supabaseServiceRole, user.id, tradeId)) ||
    ""

  if (!conversationId) {
    const opened = await openTradeConversation(supabaseServiceRole, user.id, tradeId)
    if (opened.error || !opened.conversationId) {
      return NextResponse.json(
        { error: opened.error ?? "conversation_open_failed", code: "persist_failed" },
        { status: 500 }
      )
    }
    conversationId = opened.conversationId
  }

  const rate = await consumeDurableUserRateLimit(user.id, "ai_analyze_trade")
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate.retryAfterSec)
  }

  const userQuestionText =
    userMsg.openaiContent?.trim() || userMsg.displayContent.trim()

  const priorUserText = extractPriorUserTextFromWireMessages(
    body.messages ?? [],
    userMsg.displayContent
  )

  const context = await buildAuthoritativeTradeContext(
    supabaseServiceRole,
    user.id,
    tradeId,
    { userQuestion: userQuestionText, priorUserText }
  )
  if (!context) {
    return NextResponse.json(
      {
        error: "Trade not found",
        reply: "We couldn't find that trade. Refresh and try again.",
        code: "trade_not_found",
      },
      { status: 404 }
    )
  }

  const userAttachments = parseAttachments(userMsg.attachments)
  const attachedTradeIds = tradeIdsFromAttachments(userAttachments).filter(
    (id) => id !== tradeId
  )
  const priorWire = body.messages ?? []
  const priorTradeIds = priorWire.flatMap((m) =>
    m?.role === "user"
      ? tradeIdsFromAttachments(parseAttachments(m.attachments))
      : []
  )
  const contextCache = await warmAuthoritativeTradeContextCache(
    supabaseServiceRole,
    user.id,
    [...priorTradeIds, ...attachedTradeIds]
  )
  const attachedTradesBlock =
    attachedTradeIds.length > 0
      ? await buildAttachedTradesPromptSection(
          supabaseServiceRole,
          user.id,
          attachedTradeIds,
          contextCache
        )
      : ""

  const uploadUrls = await resolveOpenAiImageUrls(
    supabaseServiceRole,
    user.id,
    userAttachments,
    contextCache
  )

  const imageUrl = publicImageUrlFromStoragePath(context.imagePath)
  const primaryImageUrls = [
    ...(imageUrl ? [imageUrl] : []),
    ...uploadUrls,
  ]
  const primaryImages = primaryImageUrls.map((url) => ({
    kind: "image_url" as const,
    url,
  }))

  const userDirective = buildTradeTurnUserDirective({
    promptKey: userMsg.promptKey,
    displayContent: userMsg.displayContent.trim(),
    openaiContent: userMsg.openaiContent,
  })

  let primaryPrompt = `${buildAuthoritativeTradeAnalysisPrompt(context, {
    hasScreenshot: Boolean(imageUrl) || uploadUrls.length > 0,
    deferOutputFormat: true,
    anchorTradeId: tradeId,
    hasPriorTurns: priorWire.length > 0,
  })}

${userDirective}`

  if (attachedTradesBlock.trim()) {
    primaryPrompt += `

ADDITIONAL TRADES FOR COMPARISON (attached by user; not the primary conversation trade):
${attachedTradesBlock}

COMPARISON RULES:
- The PRIMARY trade for this conversation remains the anchor trade (${tradeId}).
- When the user asks to compare, contrast execution, psychology, sizing, rules, and outcomes between the PRIMARY trade and attached trades only using supplied data.
- Attached trade blocks include their own scoped trading intelligence; do not merge or widen the primary trade's historical scope.
- Each attached trade's chart screenshot is sent when available — analyze only what is visible.`
  }

  const priorMessages = await buildEnrichedCoachPriorMessages(
    supabaseServiceRole,
    user.id,
    priorWire,
    contextCache
  )

  const persistAttachments = [...userAttachments]
  if (context.imagePath) {
    persistAttachments.unshift({
      kind: "screenshot",
      url: imageUrl ?? "",
      storagePath: context.imagePath,
      tradeId,
    })
  }

  try {
    const completion = await runCoachCompletionWithAnalytics({
      systemPrompt: TRADE_AI_TURN_SYSTEM_PROMPT,
      primaryUserPrompt: primaryPrompt,
      primaryImages,
      priorMessages,
      bundle: context.intelligenceBundle,
    })

    const assistantId =
      assistantMessageId ||
      crypto.randomUUID()

    const userTurn: AiTurnUserMessageInput = {
      id: userMessageId,
      displayContent: userMsg.displayContent.trim(),
      openaiContent: userMsg.openaiContent?.trim() || userMsg.displayContent.trim(),
      promptKey: userMsg.promptKey ?? null,
      attachments: persistAttachments,
      createdAt: userMsg.createdAt ?? null,
    }

    const persisted = await appendTurnIdempotent(
      supabaseServiceRole,
      user.id,
      conversationId,
      userTurn,
      {
        id: assistantId,
        content: completion.reply,
        createdAt: new Date().toISOString(),
      }
    )

    if (persisted.error) {
      console.error("[ai/trade-turn] persist failed", persisted.error)
      return NextResponse.json(
        {
          reply: completion.reply,
          result: completion.reply,
          conversationId,
          assistantMessageId: assistantId,
          userMessageId,
          persistError: persisted.error,
          code: "persist_failed",
          shouldPersist: false,
        },
        { status: 200 }
      )
    }

    await supabaseServiceRole
      .from("trades")
      .update({ ai_feedback: completion.reply })
      .eq("id", tradeId)
      .eq("user_id", user.id)

    await logAiUsageWithCoachTelemetry(supabaseServiceRole, {
      userId: user.id,
      conversationId,
      route: "ai/trade-turn",
      model: completion.usage.model,
      promptTokens: completion.usage.promptTokens,
      completionTokens: completion.usage.completionTokens,
      totalTokens: completion.usage.totalTokens,
      rawPromptTokens: completion.usage.rawPromptTokens,
      rawCompletionTokens: completion.usage.rawCompletionTokens,
      rawTotalTokens: completion.usage.rawTotalTokens,
      toolCallsUsed: completion.toolCallsUsed,
    })

    return NextResponse.json({
      reply: completion.reply,
      result: completion.reply,
      conversationId,
      assistantMessageId: assistantId,
      userMessageId,
      persisted: persisted.result,
      shouldPersist: true,
    })
  } catch (error) {
    const failure = analyzeTradeFailureFromError(error)
    console.error("[ai/trade-turn] Analysis error", {
      code: failure.code,
      tradeId,
      userId: user.id,
    })
    return NextResponse.json(
      {
        error: failure.error,
        reply: failure.reply,
        code: failure.code,
        conversationId,
      },
      { status: failure.status }
    )
  }
}