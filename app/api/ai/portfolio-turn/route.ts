import { NextResponse } from "next/server"
import { getRouteUserAuth, supabaseServiceRole } from "@/app/api/_lib/getRouteUser"
import {
  consumeDurableUserRateLimit,
  rateLimitExceededResponse,
} from "@/lib/server/durableUserRateLimit"
import { requireAIFeatureEntitlement } from "@/lib/server/requireAIFeatureEntitlement"
import { analyzeTradeFailureFromError } from "@/lib/server/openAiRouteSupport"
import { buildPortfolioAnalysisContext } from "@/lib/server/ai/aiPortfolioContextBuilder"
import { runCoachCompletionWithAnalytics } from "@/lib/server/ai/aiCoachCompletionWithAnalytics"
import {
  appendTurnIdempotent,
  countConversationMessages,
  createPortfolioConversation,
  lockPortfolioConversationScope,
  logAiUsageWithCoachTelemetry,
} from "@/lib/server/ai/aiConversationService"
import type { AiPortfolioScope } from "@/lib/server/ai/aiConversationTypes"
import { parseAttachments } from "@/lib/server/ai/aiMessageAttachments"
import {
  buildAttachedTradesPromptSection,
  buildEnrichedCoachPriorMessages,
  resolveOpenAiImageUrls,
  tradeIdsFromAttachments,
  warmAuthoritativeTradeContextCache,
} from "@/lib/server/ai/aiCoachAttachmentResolver"
import {
  PORTFOLIO_TURN_SYSTEM_PROMPT,
  buildPortfolioTurnPrimaryPrompt,
} from "@/lib/generalTradeCoachPrompt"
import { extractPriorUserTextFromWireMessages } from "@/lib/server/ai/tradingIntelligence/extractPriorUserText"
import { extractPortfolioScopeFromConversation } from "@/lib/server/ai/tradingIntelligence/resolveScope"
import { enrichPortfolioScopeLabels } from "@/lib/server/ai/aiPortfolioScopeLabels"

export const runtime = "nodejs"
export const maxDuration = 60

export async function POST(req: Request) {
  const { user } = await getRouteUserAuth(req)
  if (!user) {
    return NextResponse.json(
      { error: "Unauthorized", reply: "Sign in to use Trade AI.", code: "unauthorized" },
      { status: 401 }
    )
  }

  const entitlement = await requireAIFeatureEntitlement(user.id, {
    reply: "AI Analyst is a Pro feature.",
  })
  if (!entitlement.ok) {
    return entitlement.response
  }

  let body: {
    conversationId?: string | null
    createConversation?: boolean
    title?: string
    scope?: AiPortfolioScope
    userMessage?: {
      id?: string
      displayContent?: string
      openaiContent?: string
      createdAt?: string | null
      attachments?: unknown
    }
    assistantMessageId?: string
    messages?: Array<{ role?: string; content?: string; attachments?: unknown }>
  }

  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON", code: "invalid_json" }, { status: 400 })
  }

  const userMsg = body.userMessage
  if (!userMsg?.id || !userMsg.displayContent?.trim()) {
    return NextResponse.json({ error: "Missing user message", code: "invalid_request" }, { status: 400 })
  }

  let conversationId = body.conversationId?.trim() ?? ""
  let scope: AiPortfolioScope = body.scope ?? { preset: "all_time", accountIds: "all" }

  if (!conversationId && body.createConversation !== false) {
    const created = await createPortfolioConversation(
      supabaseServiceRole,
      user.id,
      body.title?.trim() || "General Trade AI",
      scope
    )
    if (created.error || !created.conversationId) {
      return NextResponse.json(
        { error: created.error ?? "conversation_create_failed" },
        { status: 500 }
      )
    }
    conversationId = created.conversationId
  }

  if (!conversationId) {
    return NextResponse.json({ error: "Missing conversationId", code: "invalid_request" }, { status: 400 })
  }

  const { data: convRow } = await supabaseServiceRole
    .from("ai_coach_conversations")
    .select("id, kind, scope")
    .eq("id", conversationId)
    .eq("user_id", user.id)
    .maybeSingle()

  if (!convRow) {
    return NextResponse.json({ error: "Conversation not found", code: "not_found" }, { status: 404 })
  }

  const storedScope = extractPortfolioScopeFromConversation(convRow.scope)

  const persistedMessageCount = await countConversationMessages(
    supabaseServiceRole,
    user.id,
    conversationId
  )
  const clientPriorTurns = (body.messages ?? []).filter(
    (m) => m && (m.role === "user" || m.role === "assistant")
  ).length
  const hasPriorTurns =
    persistedMessageCount > 0 || clientPriorTurns > 0

  if (storedScope?.scopeLocked || hasPriorTurns) {
    if (!storedScope) {
      return NextResponse.json(
        {
          error: "Conversation scope is not available for this thread.",
          code: "scope_not_persisted",
        },
        { status: 409 }
      )
    }
    scope = await enrichPortfolioScopeLabels(supabaseServiceRole, user.id, storedScope)
  } else {
    scope = body.scope ?? storedScope ?? { preset: "all_time", accountIds: "all" }
    scope = await lockPortfolioConversationScope(
      supabaseServiceRole,
      user.id,
      conversationId,
      scope
    )
  }

  const rate = await consumeDurableUserRateLimit(user.id, "ai_analyze_trade")
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate.retryAfterSec)
  }

  const userQuestion =
    userMsg.openaiContent?.trim() || userMsg.displayContent.trim()

  const priorUserText = extractPriorUserTextFromWireMessages(
    body.messages ?? [],
    userMsg.displayContent
  )

  const portfolio = await buildPortfolioAnalysisContext(
    supabaseServiceRole,
    user.id,
    scope,
    { userQuestion, priorUserText }
  )

  const userAttachments = parseAttachments(userMsg.attachments)
  const attachedTradeIds = tradeIdsFromAttachments(userAttachments)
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

  const primaryPrompt = buildPortfolioTurnPrimaryPrompt({
    scopeLabel: portfolio.scopeLabel,
    statisticsBlock: portfolio.statisticsBlock,
    tradesCsvBlock: portfolio.tradesCsvBlock,
    limitations: portfolio.limitations,
    attachedTradesBlock: attachedTradesBlock || undefined,
    userQuestion,
    hasPriorTurns,
  })

  const attachmentUrls = await resolveOpenAiImageUrls(
    supabaseServiceRole,
    user.id,
    userAttachments,
    contextCache
  )
  const primaryImages = attachmentUrls.map((url) => ({
    kind: "image_url" as const,
    url,
  }))

  const priorMessages = await buildEnrichedCoachPriorMessages(
    supabaseServiceRole,
    user.id,
    priorWire,
    contextCache
  )

  try {
    const completion = await runCoachCompletionWithAnalytics({
      systemPrompt: PORTFOLIO_TURN_SYSTEM_PROMPT,
      primaryUserPrompt: primaryPrompt,
      primaryImages,
      priorMessages,
      bundle: portfolio.intelligenceBundle,
    })

    const assistantId = body.assistantMessageId?.trim() || crypto.randomUUID()

    const persisted = await appendTurnIdempotent(
      supabaseServiceRole,
      user.id,
      conversationId,
      {
        id: userMsg.id,
        displayContent: userMsg.displayContent.trim(),
        openaiContent: userMsg.openaiContent?.trim() || userMsg.displayContent.trim(),
        attachments: userAttachments,
        createdAt: userMsg.createdAt ?? null,
      },
      {
        id: assistantId,
        content: completion.reply,
        createdAt: new Date().toISOString(),
      }
    )

    if (persisted.error) {
      return NextResponse.json(
        {
          reply: completion.reply,
          conversationId,
          persistError: persisted.error,
          code: "persist_failed",
          shouldPersist: false,
        },
        { status: 200 }
      )
    }

    await logAiUsageWithCoachTelemetry(supabaseServiceRole, {
      userId: user.id,
      conversationId,
      route: "ai/portfolio-turn",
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
      conversationId,
      assistantMessageId: assistantId,
      persisted: persisted.result,
      shouldPersist: true,
    })
  } catch (error) {
    const failure = analyzeTradeFailureFromError(error)
    return NextResponse.json(
      { error: failure.error, reply: failure.reply, code: failure.code },
      { status: failure.status }
    )
  }
}