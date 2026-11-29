import type { PsychologyCoachFactsPayload } from "@/lib/psychologyCoachPrompt"
import type { TradingIntelligenceBundle } from "@/lib/server/ai/tradingIntelligence/types"

const RELATIVE_TOLERANCE = 0.05
const ABSOLUTE_TOLERANCE = 3

/** Adds a limitation when client facts trade count diverges materially from server bundle. */
export function scopeFactsAlignmentLimitation(
  bundle: TradingIntelligenceBundle,
  clientFacts?: PsychologyCoachFactsPayload
): string | null {
  if (clientFacts?.baseline?.tradeCount == null) return null
  const clientCount = clientFacts.baseline?.tradeCount
  if (clientCount == null || !Number.isFinite(clientCount)) return null

  const serverCount = bundle.performance.tradeCount
  const delta = Math.abs(serverCount - clientCount)
  const threshold = Math.max(
    ABSOLUTE_TOLERANCE,
    Math.round(clientCount * RELATIVE_TOLERANCE)
  )
  if (delta <= threshold) return null

  return (
    `Scope alignment: server bundle has ${serverCount} eligible trades; client facts snapshot reports ${clientCount}. ` +
    "Server bundle and dynamic analytics are authoritative — do not recalculate from the client snapshot."
  )
}