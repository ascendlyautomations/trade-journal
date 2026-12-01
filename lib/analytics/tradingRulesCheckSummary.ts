import type {
  RuleCheckId,
  RuleCheckRecord,
} from "@/lib/analytics/tradingRulesComplianceAnalytics"

export type RuleCheckTotals = {
  ruleId: RuleCheckId
  ruleLabel: string
  followed: number
  violated: number
  unevaluated: number
  evaluated: number
  adherencePercent: number | null
}

export function summarizeChecksByRule(
  checks: readonly RuleCheckRecord[]
): RuleCheckTotals[] {
  const byId = new Map<
    RuleCheckId,
    { ruleLabel: string; followed: number; violated: number; unevaluated: number }
  >()

  for (const row of checks) {
    let bucket = byId.get(row.ruleId)
    if (!bucket) {
      bucket = { ruleLabel: row.ruleLabel, followed: 0, violated: 0, unevaluated: 0 }
      byId.set(row.ruleId, bucket)
    }
    if (row.outcome === "followed") bucket.followed += 1
    else if (row.outcome === "violated") bucket.violated += 1
    else bucket.unevaluated += 1
  }

  return [...byId.entries()]
    .map(([ruleId, row]) => {
      const evaluated = row.followed + row.violated
      const adherencePercent =
        evaluated > 0 ? Math.round((row.followed / evaluated) * 100) : null
      return {
        ruleId,
        ruleLabel: row.ruleLabel,
        followed: row.followed,
        violated: row.violated,
        unevaluated: row.unevaluated,
        evaluated,
        adherencePercent,
      }
    })
    .filter((row) => row.evaluated > 0 || row.unevaluated > 0)
    .sort((a, b) => b.violated - a.violated || a.ruleLabel.localeCompare(b.ruleLabel))
}