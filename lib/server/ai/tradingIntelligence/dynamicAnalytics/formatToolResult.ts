import type { DynamicAnalyticsResult } from "./types"

function fmtNum(n: number | null | undefined, digits = 2): string {
  if (n == null || !Number.isFinite(n)) return "n/a"
  if (Math.abs(n) < 1 && n !== 0) return n.toFixed(4).replace(/\.?0+$/, "")
  return n.toFixed(digits).replace(/\.?0+$/, "")
}

export function formatDynamicAnalyticsForTool(result: DynamicAnalyticsResult): string {
  const lines: string[] = [
    "DYNAMIC ANALYTICS RESULT (full scoped population, authoritative):",
    `Scope eligible trades: ${result.scopeEligibleTrades}`,
    `Filter matched trades: ${result.filteredTrades}`,
    `Priced in filter: ${result.pricedInFilter}`,
    result.associationDisclaimer,
  ]

  if (result.limitations.length) {
    lines.push(
      "Request limitations:",
      ...result.limitations.map((l) => `- ${l}`)
    )
  }

  lines.push(
    "Scope baseline metrics:",
    ...Object.entries(result.baseline).map(
      ([k, v]) => `  ${k}: ${k.includes("rate") ? fmtNum(v, 4) : fmtNum(v)}`
    )
  )

  if (result.compare) {
    lines.push(
      "Complement baseline (scope trades NOT matching filters):",
      ...Object.entries(result.compare).map(
        ([k, v]) => `  ${k}: ${k.includes("rate") ? fmtNum(v, 4) : fmtNum(v)}`
      )
    )
  }

  for (const group of result.groups) {
    const label = Object.entries(group.groupLabels)
      .map(([k, v]) => `${k}=${v}`)
      .join(", ")
    lines.push(`Group ${label || group.groupKey}:`)
    for (const [k, v] of Object.entries(group.metrics)) {
      lines.push(`  ${k}: ${k.includes("rate") ? fmtNum(v, 4) : fmtNum(v)}`)
    }
    if (group.limitations.length) {
      lines.push(...group.limitations.map((l) => `  note: ${l}`))
    }
  }

  return lines.join("\n")
}