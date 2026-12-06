export type TradeAnalysisChatMessage = {
  role: "user" | "assistant"
  content: string
  id?: string
}

/**
 * Authoritative order: ai_coach trade conversation messages → legacy `ai_feedback` single turn.
 */
export function mergeTradeAnalysisMessages(input: {
  coachMessages: TradeAnalysisChatMessage[]
  aiFeedback?: string | null
}): TradeAnalysisChatMessage[] {
  if (input.coachMessages.length > 0) return input.coachMessages
  const legacy = input.aiFeedback?.trim()
  if (!legacy) return []
  return [{ role: "assistant", content: legacy }]
}