import { NextResponse } from "next/server"
import { getRouteUserAuth, supabaseServiceRole } from "@/app/api/_lib/getRouteUser"
import { openAiApiKey } from "@/lib/server/openAiRouteSupport"
import {
  buildPsychologyCoachOpenAiMessages,
  splitPsychologyCoachOpenAiTurn,
  type PsychologyCoachFactsPayload,
} from "@/lib/psychologyCoachPrompt"
import { runCoachCompletionWithAnalytics } from "@/lib/server/ai/aiCoachCompletionWithAnalytics"
import { openAiErrorMetaForLog } from "@/lib/server/openAiRouteSupport"
import {
  consumeDurableUserRateLimit,
  rateLimitExceededResponse,
} from "@/lib/server/durableUserRateLimit"
import { requireAIFeatureEntitlement } from "@/lib/server/requireAIFeatureEntitlement"
import type { Json } from "@/lib/database.types"
import { mapOpenAiErrorToHttp, openAiCoachModel } from "@/lib/server/openAiChatCompletion"
import {
  appendAssistantMessageIdempotent,
  appendTurnIdempotent,
  countConversationMessages,
  createPsychologyConversation,
  lockPsychologyConversationPortfolioScope,
  logAiUsageWithCoachTelemetry,
} from "@/lib/server/ai/aiConversationService"
import type { AiPortfolioScope } from "@/lib/server/ai/aiConversationTypes"
import { parseAttachments } from "@/lib/server/ai/aiMessageAttachments"
import {
  buildAttachedTradesPromptSection,
  enrichCoachPriorMessagesFromWire,
  resolveOpenAiImageUrls,
  tradeIdsFromAttachments,
  warmAuthoritativeTradeContextCache,
} from "@/lib/server/ai/aiCoachAttachmentResolver"
import { buildTradingIntelligenceBundle } from "@/lib/server/ai/tradingIntelligence/buildTradingIntelligenceBundle"
import type { TradingIntelligenceBundle } from "@/lib/server/ai/tradingIntelligence/types"
import { composeCoachContext } from "@/lib/server/ai/tradingIntelligence/composeCoachContext"
import {
  asPortfolioScope,
  extractPortfolioScopeFromConversation,
} from "@/lib/server/ai/tradingIntelligence/resolveScope"
import { extractPriorUserTextFromWireMessages } from "@/lib/server/ai/tradingIntelligence/extractPriorUserText"
import { enrichPortfolioScopeLabels } from "@/lib/server/ai/aiPortfolioScopeLabels"
import { resolvePsychologyCoachPortfolioScope } from "@/lib/server/ai/psychologyCoachPortfolioScope"
import { scopeFactsAlignmentLimitation } from "@/lib/server/ai/validateCoachScopeAlignment"
import { psychologyPrefsToPortfolioScope } from "@/lib/psychology/psychologyPrefsToPortfolioScope"

export const runtime = "nodejs"
export const maxDuration = 60

export async function POST(req: Request) {
  const { user } = await getRouteUserAuth(req)

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (!openAiApiKey()) {
    return NextResponse.json(
      { error: "AI service unavailable" },
      { status: 503 }
    )
  }

  const rate = await consumeDurableUserRateLimit(user.id, "ai_psychology_coach")
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate.retryAfterSec)
  }

  const entitlement = await requireAIFeatureEntitlement(user.id, {
    reply:
      "Psychology Coach AI is a TraxPro feature. Upgrade your plan on the web to unlock it.",
  })
  if (!entitlement.ok) {
    return entitlement.response
  }

  const traceId = crypto.randomUUID().slice(0, 8)
  let tracePhase = "start"

  try {
    const body = await req.json()
    const clientFacts = body?.facts as PsychologyCoachFactsPayload | undefined
    const mode = typeof body?.mode === "string" ? body.mode : "explain"
    const messages = Array.isArray(body?.messages) ? body.messages : []
    const bodyPortfolioScope = asPortfolioScope(
      body?.portfolioScope ?? body?.scope
    )

    if (body?.userId && body.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const openAiMode = mode === "followUp" ? "followUp" : "explain"
    const cachedReply =
      typeof body?.cachedReply === "string" ? body.cachedReply.trim() : ""
    const persistCachedOnly =
      body?.persistCachedOnly === true &&
      openAiMode === "explain" &&
      cachedReply.length > 0

    let conversationId =
      typeof body?.conversationId === "string" ? body.conversationId.trim() : ""

    const { data: convRow } = conversationId
      ? await supabaseServiceRole
          .from("ai_coach_conversations")
          .select("id, scope, scope_fingerprint, facts_hash")
          .eq("id", conversationId)
          .eq("user_id", user.id)
          .maybeSingle()
      : { data: null }

    const conversationPortfolioScope =
      extractPortfolioScopeFromConversation(convRow?.scope) ?? null

    const clientPriorTurns = messages.filter(
      (m: { role?: string; content?: string }) =>
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    ).length
    const persistedMessageCount = conversationId
      ? await countConversationMessages(
          supabaseServiceRole,
          user.id,
          conversationId
        )
      : 0
    const hasPriorTurns =
      persistedMessageCount > 0 || clientPriorTurns > 0

    const copyGroupAccountIds = Array.isArray(body?.copyGroupAccountIds)
      ? (body.copyGroupAccountIds as string[]).filter(Boolean)
      : null
    const copyTradingAllAccountIds = Array.isArray(body?.copyTradingAllAccountIds)
      ? (body.copyTradingAllAccountIds as string[]).filter(Boolean)
      : null

    let portfolioScope: AiPortfolioScope | null = await resolvePsychologyCoachPortfolioScope(
      supabaseServiceRole,
      user.id,
      {
        explicitScope: bodyPortfolioScope,
        conversationScope: conversationPortfolioScope,
        clientFacts,
        scopePrefs: body?.psychologyScopePrefs ?? body?.scopePrefs,
        copyGroupAccountIds,
        copyTradingAllAccountIds,
      }
    )

    if (!portfolioScope && body?.psychologyScopePrefs) {
      const mapped = psychologyPrefsToPortfolioScope(
        body.psychologyScopePrefs as import("@/lib/psychology/psychologyAnalyticsScopePrefs").PsychologyAnalyticsScopePrefs,
        {
          scopeLabel: clientFacts?.scope?.label,
          copyGroupAccountIds: copyGroupAccountIds ?? undefined,
          copyTradingAllAccountIds: copyTradingAllAccountIds ?? undefined,
        }
      )
      portfolioScope = mapped
    }

    if (conversationPortfolioScope?.scopeLocked || hasPriorTurns) {
      if (!conversationPortfolioScope) {
        return NextResponse.json(
          {
            error: "Conversation scope is not available for this thread.",
            code: "scope_not_persisted",
          },
          { status: 409 }
        )
      }
      portfolioScope = await enrichPortfolioScopeLabels(
        supabaseServiceRole,
        user.id,
        conversationPortfolioScope
      )
    } else if (bodyPortfolioScope && conversationId) {
      portfolioScope = await lockPsychologyConversationPortfolioScope(
        supabaseServiceRole,
        user.id,
        conversationId,
        bodyPortfolioScope
      )
    }

    if (!portfolioScope) {
      return NextResponse.json(
        {
          error:
            "Portfolio scope could not be resolved. Reopen Psychology Coach from analytics with your dashboard filters, or send portfolioScope explicitly.",
          code: "scope_unresolved",
        },
        { status: 409 }
      )
    }

    let facts: PsychologyCoachFactsPayload | undefined = clientFacts
    let serverIntelligenceAppendix = ""
    let usedClientFactsForCheckIns = false
    let intelligenceBundle: TradingIntelligenceBundle | null = null
    const analyticsSource: "server" | "client_snapshot" = portfolioScope
      ? "server"
      : "client_snapshot"

    if (portfolioScope) {
      const bundle = await buildTradingIntelligenceBundle(
        supabaseServiceRole,
        user.id,
        portfolioScope,
        { scopeFingerprint: convRow?.scope_fingerprint ?? undefined }
      )
      intelligenceBundle = bundle
      facts = bundle.coachFacts as unknown as PsychologyCoachFactsPayload
      const checkInLoadFailed = bundle.coverage.limitations.some((line) =>
        line.includes("Daily check-ins could not be loaded")
      )
      if (checkInLoadFailed && clientFacts) {
        facts = clientFacts
        usedClientFactsForCheckIns = true
      }
      const userQuestion =
        typeof body?.userMessage?.displayContent === "string"
          ? body.userMessage.displayContent
          : messages
              .filter((m: { role?: string }) => m.role === "user")
              .map((m: { content?: string }) => String(m.content ?? ""))
              .slice(-1)[0] ?? ""
      const priorUserText = extractPriorUserTextFromWireMessages(
        messages,
        typeof body?.userMessage?.displayContent === "string"
          ? body.userMessage.displayContent
          : undefined
      )
      const scopeAlignment = scopeFactsAlignmentLimitation(bundle, clientFacts)
      const composed = composeCoachContext({
        bundle,
        coach: "psychology",
        userQuestion: String(userQuestion),
        priorUserText,
      })
      const composedLimitations = [...composed.limitations]
      if (scopeAlignment) composedLimitations.push(scopeAlignment)
      serverIntelligenceAppendix = [
        usedClientFactsForCheckIns
          ? "CHECK-IN SOURCE: Client facts snapshot (server check-in query failed). Server trade analytics below still govern scoped trade counts."
          : "NUMBERS AUTHORITY: Server-built analytics and SERVER TRADING INTELLIGENCE below override any conflicting figures in the client facts payload.",
        composed.authorityBlock,
        composed.sampleRowBlock,
        composedLimitations.length
          ? `LIMITATIONS:\n${composedLimitations.map((l) => `- ${l}`).join("\n")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n")
    }

    const hasThreadMessages = messages.some(
      (m: { role?: string; content?: string }) =>
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )

    let conversationCreateError: string | undefined

    if (!conversationId && body?.createConversation !== false && (persistCachedOnly || hasThreadMessages)) {
      tracePhase = "create_conversation"
      const scope = facts!.scope ?? {}
      const createPortfolioScope =
        portfolioScope && !portfolioScope.scopeLocked
          ? { ...portfolioScope, scopeLabel: portfolioScope.scopeLabel ?? scope.label }
          : portfolioScope ?? undefined
      const created = await createPsychologyConversation(supabaseServiceRole, user.id, {
        title: `Psychology Coach · ${scope.label ?? "Analytics"}`,
        scopeLabel: String(scope.label ?? "Analytics"),
        scopeFingerprint: String(scope.fingerprint ?? facts!.factsHash ?? ""),
        factsHash: String(facts!.factsHash ?? ""),
        scope: {
          label: scope.label,
          fingerprint: scope.fingerprint,
          factsHash: facts!.factsHash,
        },
        portfolioScope: createPortfolioScope,
        factsSnapshot: facts as unknown as Record<string, unknown>,
      })
      if (created.conversationId) {
        conversationId = created.conversationId
        if (bodyPortfolioScope) {
          portfolioScope = await lockPsychologyConversationPortfolioScope(
            supabaseServiceRole,
            user.id,
            conversationId,
            bodyPortfolioScope
          )
        }
      } else if (created.error) {
        conversationCreateError = created.error
        console.warn("[PsychologyCoachTrace] conversation.create_failed", {
          traceId,
          code: created.error.slice(0, 80),
        })
      }
    }

    const assistantMessageId =
      typeof body?.assistantMessageId === "string"
        ? body.assistantMessageId.trim()
        : crypto.randomUUID()

    if (persistCachedOnly) {
      tracePhase = "persist_cached"
      let persistError: string | undefined
      if (conversationId) {
        const persisted = await appendAssistantMessageIdempotent(
          supabaseServiceRole,
          user.id,
          conversationId,
          {
            id: assistantMessageId,
            content: cachedReply,
            promptKey: "psychology_explain",
            createdAt: new Date().toISOString(),
          }
        )
        persistError = persisted.error
      }
      console.info("[PsychologyCoachTrace] request.done", {
        traceId,
        phase: tracePhase,
        status: 200,
        replyLen: cachedReply.length,
        hasConversation: Boolean(conversationId),
        persistCachedOnly: true,
      })
      return NextResponse.json({
        reply: cachedReply,
        usage: null,
        conversationId: conversationId || null,
        assistantMessageId,
        persistError: persistError ?? null,
        shouldPersist: !persistError && Boolean(conversationId),
        persistedCached: true,
      })
    }

    const isHeadlessCoachMode = mode === "summary" || mode === "reportSummary"
    if (
      !persistCachedOnly &&
      !hasThreadMessages &&
      openAiMode === "explain" &&
      !isHeadlessCoachMode
    ) {
      return NextResponse.json(
        { error: "Send a message to start Psychology Coach." },
        { status: 400 }
      )
    }

    tracePhase = "openai"
    const openAiMessages = buildPsychologyCoachOpenAiMessages(facts!, mode, messages)
    const turn = splitPsychologyCoachOpenAiTurn(openAiMessages)
    if (serverIntelligenceAppendix.trim()) {
      turn.primaryUserPrompt += `\n\nSERVER TRADING INTELLIGENCE (${analyticsSource}):\n${serverIntelligenceAppendix}`
    }

    const userAttachments = parseAttachments(
      body?.userMessage?.attachments
    )
    const currentTradeIds = tradeIdsFromAttachments(userAttachments)
    const threadTradeIds = messages.flatMap(
      (m: { role?: string; attachments?: unknown }) =>
        m?.role === "user"
          ? tradeIdsFromAttachments(parseAttachments(m.attachments))
          : []
    )
    const contextCache = await warmAuthoritativeTradeContextCache(
      supabaseServiceRole,
      user.id,
      [...threadTradeIds, ...currentTradeIds]
    )
    const attachedTradesBlock =
      currentTradeIds.length > 0
        ? await buildAttachedTradesPromptSection(
            supabaseServiceRole,
            user.id,
            currentTradeIds,
            contextCache
          )
        : ""

    let primaryUserPrompt = turn.primaryUserPrompt
    if (attachedTradesBlock.trim()) {
      primaryUserPrompt += `

ATTACHED TRADES (reference only; locked portfolio scope unchanged):
${attachedTradesBlock}

Compare or contrast attached trades only when the user asks. Do not change portfolio-scope analytics.`
    }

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

    const priorMessages = await enrichCoachPriorMessagesFromWire(
      supabaseServiceRole,
      user.id,
      turn.priorMessages,
      messages,
      contextCache
    )

    console.info("[PsychologyCoachTrace] openai.request", {
      traceId,
      phase: tracePhase,
      model: openAiCoachModel(),
      mode: openAiMode,
      anchorUserChars: primaryUserPrompt.length,
      priorTurns: priorMessages.length,
    })

    const completion = await runCoachCompletionWithAnalytics({
      systemPrompt: turn.systemPrompt,
      primaryUserPrompt,
      primaryImages,
      priorMessages,
      bundle: intelligenceBundle,
    })

    const reply = completion.reply
    if (!reply) {
      return NextResponse.json({ error: "No response generated" }, { status: 500 })
    }

    tracePhase = "log_usage"
    try {
      await logAiUsageWithCoachTelemetry(supabaseServiceRole, {
        userId: user.id,
        conversationId: conversationId || null,
        route: "psychology-coach",
        model: openAiCoachModel(),
        promptTokens: completion.usage.promptTokens,
        completionTokens: completion.usage.completionTokens,
        totalTokens: completion.usage.totalTokens,
        rawPromptTokens: completion.usage.rawPromptTokens,
        rawCompletionTokens: completion.usage.rawCompletionTokens,
        rawTotalTokens: completion.usage.rawTotalTokens,
        toolCallsUsed: completion.toolCallsUsed,
      })
    } catch (usageError) {
      console.warn("[PsychologyCoachTrace] usage.log_failed", {
        traceId,
        message: usageError instanceof Error ? usageError.message.slice(0, 120) : "unknown",
      })
    }

    let persistError: string | undefined =
      conversationCreateError && !conversationId
        ? `conversation_create_failed: ${conversationCreateError}`
        : undefined
    let persistedTurn = false
    if (conversationId) {
      const userMsg = body?.userMessage as
        | {
            id?: string
            displayContent?: string
            createdAt?: string
          }
        | undefined

      if (openAiMode === "followUp" && userMsg?.id && userMsg.displayContent?.trim()) {
        const persisted = await appendTurnIdempotent(
          supabaseServiceRole,
          user.id,
          conversationId,
          {
            id: userMsg.id,
            displayContent: userMsg.displayContent.trim(),
            openaiContent: userMsg.displayContent.trim(),
            promptKey: "psychology_follow_up",
            attachments: userAttachments,
            createdAt: userMsg.createdAt ?? null,
          },
          {
            id: assistantMessageId,
            content: reply,
            createdAt: new Date().toISOString(),
          }
        )
        persistError = persisted.error
        persistedTurn = Boolean(persisted.result)
      } else {
        const persisted = await appendAssistantMessageIdempotent(
          supabaseServiceRole,
          user.id,
          conversationId,
          {
            id: assistantMessageId,
            content: reply,
            promptKey:
              openAiMode === "followUp"
                ? "psychology_follow_up"
                : "psychology_explain",
            createdAt: new Date().toISOString(),
          }
        )
        persistError = persisted.error
        persistedTurn = persisted.inserted
      }
    }

    const shouldPersist =
      !persistError && Boolean(conversationId) && persistedTurn

    const factsHash =
      typeof facts?.factsHash === "string" ? facts.factsHash : null
    if (factsHash && mode === "summary") {
      await supabaseServiceRole.from("psychology_coach_snapshots").upsert(
        {
          user_id: user.id,
          facts_hash: factsHash,
          summary_json: facts as unknown as Json,
          ai_explanation: reply,
          generated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      )
    }

    console.info("[PsychologyCoachTrace] request.done", {
      traceId,
      phase: tracePhase,
      status: 200,
      replyLen: reply.length,
      hasConversation: Boolean(conversationId),
      persistCachedOnly: false,
      persistError: persistError ?? null,
    })
    return NextResponse.json({
      reply,
      usage: {
        prompt_tokens: completion.usage.promptTokens,
        completion_tokens: completion.usage.completionTokens,
        total_tokens: completion.usage.totalTokens,
      },
      conversationId: conversationId || null,
      assistantMessageId,
      persistError: persistError ?? null,
      shouldPersist,
    })
  } catch (error) {
    const mapped = mapOpenAiErrorToHttp(error)
    const openAiMeta = openAiErrorMetaForLog(error)
    const openAiDetail =
      error && typeof error === "object" && "message" in error
        ? String((error as { message?: string }).message ?? "").slice(0, 240)
        : ""
    console.warn("[PsychologyCoachTrace] request.error", {
      traceId,
      phase: tracePhase,
      status: mapped.status,
      code: mapped.body.code ?? null,
      openAi: openAiMeta,
      openAiDetail: openAiDetail || null,
    })
    if (mapped.status >= 500 || mapped.body.code) {
      console.error("[psychology-coach]", error)
    }
    return NextResponse.json(
      mapped.body.reply
        ? { error: mapped.body.error, reply: mapped.body.reply, code: mapped.body.code }
        : {
            error:
              mapped.body.error ??
              "Psychology coach unavailable. Your analytics still work offline.",
          },
      { status: mapped.status }
    )
  }
}