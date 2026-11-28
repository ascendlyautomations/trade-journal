import type { ContextModuleId } from "@/lib/server/ai/tradingIntelligence/types"

const TOPICS: Array<{
  id: ContextModuleId
  patterns: RegExp
}> = [
  { id: "psychology_comparisons", patterns: /psychology|mindset|emotion|stress|sleep|check-?in|mood|focus|energy/i },
  { id: "matched_days", patterns: /winning day|losing day|green day|red day|profitable day|unprofitable day|daily p/i },
  { id: "cross_dimensional", patterns: /differ|correlat|versus|vs\.?|between|compare|pattern/i },
  { id: "trading_rules", patterns: /rule|compliance|adherence|violation|cap|loss limit/i },
  { id: "streaks_discipline", patterns: /revenge|streak|after loss|tilt|discipline|follow.*plan|plan adherence/i },
  { id: "performance_breakdowns", patterns: /friday|monday|weekday|session|ticker|symbol|strategy|confluence|instrument|nq|es\b/i },
  { id: "peer_trades", patterns: /similar|same setup|peer|like this trade|mistake/i },
  { id: "sample_rows", patterns: /show trades|which trades|examples?/i },
]

export function selectContextModules(input: {
  userQuestion: string
  priorUserText: string
  coach: "trade" | "portfolio" | "psychology"
}): Set<ContextModuleId> {
  const active = new Set<ContextModuleId>(["baseline", "coverage"])

  const blob = `${input.priorUserText}\n${input.userQuestion}`.toLowerCase()

  for (const topic of TOPICS) {
    if (topic.patterns.test(blob)) active.add(topic.id)
  }

  if (
    /how can i improve|everything you know|holistic|overall/i.test(blob)
  ) {
    active.add("performance_breakdowns")
    active.add("psychology_comparisons")
    active.add("cross_dimensional")
    active.add("trading_rules")
    active.add("streaks_discipline")
  }

  if (input.coach === "psychology") {
    active.add("psychology_comparisons")
    active.add("cross_dimensional")
    active.add("matched_days")
  }

  if (input.coach === "portfolio") {
    if (active.size <= 2) {
      active.add("performance_breakdowns")
      active.add("cross_dimensional")
    }
  }

  if (input.coach === "trade") {
    active.add("peer_trades")
    if (/psychology|sleep|execution|conviction|plan/i.test(blob)) {
      active.add("cross_dimensional")
      active.add("psychology_comparisons")
    }
  }

  return active
}

export function extractTickerCandidates(question: string): string[] {
  const matches = question.match(/\b[A-Z]{1,6}\b/g) ?? []
  return [...new Set(matches)].slice(0, 6)
}