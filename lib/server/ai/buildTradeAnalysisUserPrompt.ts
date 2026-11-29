import { ANALYZE_TRADE_SYSTEM_PROMPT } from "@/lib/analyzeTradePrompt"
import type { AuthoritativeTradeContext } from "@/lib/server/ai/aiTradeContextBuilder"
import { buildTradeTurnPrimaryPrompt } from "@/lib/server/ai/buildTradeTurnPrimaryPrompt"

export { ANALYZE_TRADE_SYSTEM_PROMPT }

export function buildAuthoritativeTradeAnalysisPrompt(
  context: AuthoritativeTradeContext,
  options?: {
    hasScreenshot?: boolean
    deferOutputFormat?: boolean
    anchorTradeId?: string
    hasPriorTurns?: boolean
  }
): string {
  const tradeId = options?.anchorTradeId ?? String(context.tradeForPrompt.id ?? "")
  return buildTradeTurnPrimaryPrompt({
    context,
    anchorTradeId: tradeId,
    hasScreenshot: Boolean(options?.hasScreenshot),
    hasPriorTurns: Boolean(options?.hasPriorTurns),
  })
}