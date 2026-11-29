import { NextResponse } from "next/server"
import { getRouteUserAuth, supabaseServiceRole } from "@/app/api/_lib/getRouteUser"
import { openAiApiKey } from "@/lib/server/openAiRouteSupport"
import {
  PORTFOLIO_TURN_SYSTEM_PROMPT,
  buildPortfolioTurnPrimaryPrompt,
} from "@/lib/generalTradeCoachPrompt"
import { normalizeAICoachProseResponse } from "@/lib/normalizeAIGeneratedText"
import {
  consumeDurableUserRateLimit,
  rateLimitExceededResponse,
} from "@/lib/server/durableUserRateLimit"
import { requireAIFeatureEntitlement } from "@/lib/server/requireAIFeatureEntitlement"
import { analyzeTradeFailureFromError } from "@/lib/server/openAiRouteSupport"
import { buildPortfolioAnalysisContext } from "@/lib/server/ai/aiPortfolioContextBuilder"
import { runCoachCompletionWithAnalytics } from "@/lib/server/ai/aiCoachCompletionWithAnalytics"
import { logAiUsageWithCoachTelemetry } from "@/lib/server/ai/aiConversationService"
import type { AiPortfolioScope } from "@/lib/server/ai/aiConversationTypes"
import { asPortfolioScope } from "@/lib/server/ai/tradingIntelligence/resolveScope"

export const runtime = "nodejs"
export const maxDuration = 60

/**
 * Legacy path — kept for older clients. Requires explicit portfolio scope (no broad fallbacks).
 * Prefer `/api/ai/portfolio-turn` for persisted conversations.
 */
export async function POST(req: Request) {
  const { user } = await getRouteUserAuth(req)
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  if (!openAiApiKey()) {
    return NextResponse.json({ error: "AI service unavailable" }, { status: 503 })
  }

  const entitlement = await requireAIFeatureEntitlement(user.id, {
    reply: "AI Analyst is a Pro feature.",
  })
  if (!entitlement.ok) {
    return entitlement.response
  }

  const rate = await consumeDurableUserRateLimit(user.id, "ai_analyze_trade")
  if (!rate.allowed) {
    return rateLimitExceededResponse(rate.retryAfterSec)
  }

  try {
    const body = await req.json()
    const question = typeof body?.question === "string" ? body.question.trim() : ""
    const messages = Array.isArray(body?.messages) ? body.messages : []
    if (!question) {
      return NextResponse.json({ error: "Missing question" }, { status: 400 })
    }

    const scope = asPortfolioScope(body?.scope ?? body?.portfolioScope)
    if (!scope?.preset) {
      return NextResponse.json(
        {
          error:
            "Portfolio scope is required (preset, accountIds, dates). Use General Trade AI conversation or send a locked scope.",
          code: "scope_required",
        },
        { status: 400 }
      )
    }

    const portfolio = await buildPortfolioAnalysisContext(
      supabaseServiceRole,
      user.id,
      scope as AiPortfolioScope,
      { userQuestion: question }
    )

    const prior = messages.filter(
      (m: { role?: string; content?: string }) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string"
    )

    const primaryPrompt = buildPortfolioTurnPrimaryPrompt({
      scopeLabel: portfolio.scopeLabel,
      statisticsBlock: portfolio.statisticsBlock,
      tradesCsvBlock: portfolio.tradesCsvBlock,
      limitations: portfolio.limitations,
      userQuestion: question,
      hasPriorTurns: prior.length > 0,
    })

    const completion = await runCoachCompletionWithAnalytics({
      systemPrompt: PORTFOLIO_TURN_SYSTEM_PROMPT,
      primaryUserPrompt: primaryPrompt,
      priorMessages: prior.map((m: { role: string; content: string }) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      bundle: portfolio.intelligenceBundle,
    })

    const reply = normalizeAICoachProseResponse(completion.reply) ?? completion.reply
    if (!reply) {
      return NextResponse.json({ error: "No response generated" }, { status: 500 })
    }

    await logAiUsageWithCoachTelemetry(supabaseServiceRole, {
      userId: user.id,
      route: "general-trade-coach",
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
      reply,
      usage: completion.usage,
      toolCallsUsed: completion.toolCallsUsed,
    })
  } catch (error) {
    const failure = analyzeTradeFailureFromError(error)
    return NextResponse.json(
      { error: failure.error, reply: failure.reply, code: failure.code },
      { status: failure.status }
    )
  }
}