import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import type { AiPortfolioScope } from "@/lib/server/ai/aiConversationTypes"
import { buildTradingIntelligenceBundle } from "@/lib/server/ai/tradingIntelligence/buildTradingIntelligenceBundle"
import type { TradingIntelligenceBundle } from "@/lib/server/ai/tradingIntelligence/types"
import { composeCoachContext } from "@/lib/server/ai/tradingIntelligence/composeCoachContext"
import { PORTFOLIO_TRADE_SELECT } from "@/lib/server/ai/aiPortfolioTradeQuery"

type Db = SupabaseClient<Database>

export type PortfolioContextResult = {
  scopeLabel: string
  statisticsBlock: string
  tradesCsvBlock: string
  limitations: string[]
  scopedTradeCount: number
  intelligenceBundle: TradingIntelligenceBundle
}

export async function buildPortfolioAnalysisContext(
  db: Db,
  userId: string,
  scope: AiPortfolioScope,
  options?: { userQuestion?: string; priorUserText?: string }
): Promise<PortfolioContextResult> {
  const bundle = await buildTradingIntelligenceBundle(db, userId, scope)

  const question = options?.userQuestion?.trim() ?? ""
  const composed = composeCoachContext({
    bundle,
    coach: "portfolio",
    userQuestion: question || "Give an overview of this scope.",
    priorUserText: options?.priorUserText ?? "",
  })

  const tradesCsvBlock =
    composed.sampleRowBlock ||
    "TARGETED TRADE ROWS: none selected for this question. Use full-population sections above."

  return {
    scopeLabel: bundle.resolved.scopeLabel,
    statisticsBlock: composed.authorityBlock,
    tradesCsvBlock,
    limitations: composed.limitations,
    scopedTradeCount: bundle.performance.tradeCount,
    intelligenceBundle: bundle,
  }
}

export { PORTFOLIO_TRADE_SELECT }