import type { ContextModuleId } from "@/lib/server/ai/tradingIntelligence/types"

const TOPICS: Array<{
  id: ContextModuleId
  patterns: RegExp
}> = [
  {
    id: "dashboard_analytics",
    patterns:
      /\b(setups?|strateg(y|ies)|symbols?|tickers?|instruments?|sessions?|weekdays?|weekends?|fridays?|mondays?|hours?|timing|time of day|hold(?:ing)?(?:\s+time| duration)|duration|long(?:\s+vs|\/)?\s*short|direction|profitable|profitability|losing|winners?|losers?|confluences?|tags?)\b/i,
  },
  {
    id: "psychology_comparisons",
    patterns:
      /psychology|mindset|emotion|stress|sleep|check-?in|mood|focus|energy|conviction|execution rating|plan adherence/i,
  },
  {
    id: "matched_days",
    patterns:
      /winning day|losing day|green day|red day|profitable day|unprofitable day|daily p/i,
  },
  {
    id: "cross_dimensional",
    patterns: /differ|correlat|versus|vs\.?|between|compare|pattern/i,
  },
  {
    id: "trading_rules",
    patterns: /rule|compliance|adherence|violation|cap|loss limit|preferences?/i,
  },
  {
    id: "streaks_discipline",
    patterns:
      /revenge|streak|after loss|tilt|discipline|follow.*plan|plan adherence/i,
  },
  {
    id: "performance_breakdowns",
    patterns:
      /friday|monday|weekday|session|ticker|symbol|strategy|confluence|instrument|nq|es\b|setup/i,
  },
  {
    id: "peer_trades",
    patterns: /similar|same setup|peer|like this trade|mistake/i,
  },
  {
    id: "sample_rows",
    patterns: /show trades|which trades|examples?|list trades|specific trades/i,
  },
  {
    id: "trade_notes",
    patterns:
      /\b(notes?|journal|wrote|written|observ|reasoning|pattern|theme|revenge|fomo|discipline|what did i (write|say)|public description|lessons?)\b/i,
  },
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
    /how can i improve|everything you know|holistic|overall|full breakdown|analyze my/i.test(
      blob
    )
  ) {
    active.add("dashboard_analytics")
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
    active.add("dashboard_analytics")
  }

  if (input.coach === "portfolio") {
    active.add("dashboard_analytics")
    active.add("trading_rules")
    active.add("cross_dimensional")
    active.add("psychology_comparisons")
    if (active.size <= 3) {
      active.add("performance_breakdowns")
    }
  }

  if (input.coach === "trade") {
    active.add("peer_trades")
    active.add("dashboard_analytics")
    active.add("psychology_comparisons")
    active.add("cross_dimensional")
    active.add("trading_rules")
    active.add("performance_breakdowns")
    active.add("matched_days")
    active.add("check_in_trends")
    active.add("anchor_comparisons")
    active.add("trade_notes")
    if (/revenge|streak|after loss|tilt|discipline/i.test(blob)) {
      active.add("streaks_discipline")
    }
  }

  return active
}

export function extractTickerCandidates(question: string): string[] {
  const matches = question.match(/\b[A-Z]{1,6}\b/g) ?? []
  return [...new Set(matches)].slice(0, 6)
}