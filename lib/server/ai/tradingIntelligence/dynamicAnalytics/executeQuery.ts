import { COMPARATIVE_MIN_PER_SIDE } from "@/lib/analytics/knownPnl"
import { computeMaxDrawdown } from "@/lib/dashboardMaxDrawdown"
import {
  ALLOWED_DIMENSIONS,
  ALLOWED_METRICS,
  MAX_GROUP_DIMENSIONS,
  MAX_RESULT_GROUPS,
} from "@/lib/server/ai/tradingIntelligence/dynamicAnalytics/registry"
import type {
  AnalyticsDimensionId,
  AnalyticsMetricId,
  DynamicAnalyticsFilter,
  DynamicAnalyticsGroupRow,
  DynamicAnalyticsRequest,
  DynamicAnalyticsResult,
} from "@/lib/server/ai/tradingIntelligence/dynamicAnalytics/types"
import type { AnalyticsTradeRecord } from "@/lib/server/ai/tradingIntelligence/dynamicAnalytics/preparePopulation"

function normalizeSessionToken(value: string): string {
  const t = value.toLowerCase().trim()
  if (t === "ny" || t === "nyc" || t.includes("new york")) return "new york"
  if (t === "ldn" || t.includes("london")) return "london"
  if (t.includes("asia") || t.includes("tokyo")) return "asia"
  return t
}

function consecutiveWinLabel(value: unknown): string | null {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return null
  if (n <= 0) return "0 prior wins"
  if (n === 1) return "1 prior win"
  if (n === 2) return "2 prior wins"
  return "3+ prior wins"
}

function consecutiveLossLabel(value: unknown): string | null {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return null
  if (n <= 0) return "0 prior losses"
  if (n === 1) return "1 prior loss"
  if (n === 2) return "2 prior losses"
  return "3+ prior losses"
}

const NUMERIC_SCORE_DIMENSIONS = new Set<AnalyticsDimensionId>([
  "conviction_score",
  "execution_score",
  "trading_hour_et",
])

function numericDimensionValue(
  row: AnalyticsTradeRecord,
  dimension: AnalyticsDimensionId
): number | null {
  if (dimension === "conviction_score") return row.convictionScore
  if (dimension === "execution_score") return row.executionScore
  if (dimension === "trading_hour_et") return row.tradingHourEt
  const raw = row.dimensions[dimension]
  if (raw == null) return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

function dimensionEquals(
  row: AnalyticsTradeRecord,
  dimension: AnalyticsDimensionId,
  wanted: unknown
): boolean {
  if (wanted == null) return false

  if (dimension === "consecutive_wins_before") {
    const label =
      typeof wanted === "string"
        ? wanted.toLowerCase()
        : consecutiveWinLabel(wanted)?.toLowerCase() ?? ""
    const actual = row.dimensions.consecutive_wins_before
    return actual != null && actual.toLowerCase() === label
  }

  if (dimension === "consecutive_losses_before") {
    const label =
      typeof wanted === "string"
        ? wanted.toLowerCase()
        : consecutiveLossLabel(wanted)?.toLowerCase() ?? ""
    const actual = row.dimensions.consecutive_losses_before
    return actual != null && actual.toLowerCase() === label
  }

  if (dimension === "session") {
    const actual = row.dimensions.session
    if (actual == null) return false
    const wantText = String(wanted)
    if (typeof wanted === "string" || typeof wanted === "number") {
      return normalizeSessionToken(actual) === normalizeSessionToken(wantText)
    }
    return false
  }

  const actual = row.dimensions[dimension]
  return (
    actual != null &&
    String(actual).toLowerCase() === String(wanted).toLowerCase()
  )
}

function uniqueTradeCount(rows: AnalyticsTradeRecord[]): number {
  return new Set(rows.map((r) => r.tradeId)).size
}

function matchesFilter(
  row: AnalyticsTradeRecord,
  filter: DynamicAnalyticsFilter
): boolean {
  if (!ALLOWED_DIMENSIONS.has(filter.dimension)) return false

  if (filter.dimension === "confluence_tag") {
    const wanted = filter.value
    const tags = row.confluenceTags
    if (filter.op === "eq" && typeof wanted === "string") {
      return tags.some((t) => t.toLowerCase() === wanted.toLowerCase())
    }
    if (filter.op === "in" && Array.isArray(wanted)) {
      const lower = new Set(wanted.map((v) => String(v).toLowerCase()))
      return tags.some((t) => lower.has(t.toLowerCase()))
    }
    return false
  }

  const wanted = filter.value

  if (NUMERIC_SCORE_DIMENSIONS.has(filter.dimension)) {
    const actual = numericDimensionValue(row, filter.dimension)
    switch (filter.op) {
      case "eq":
        return actual != null && actual === Number(wanted)
      case "in":
        if (!Array.isArray(wanted)) return false
        return wanted.some((v) => actual != null && actual === Number(v))
      case "gte":
        return actual != null && actual >= Number(wanted)
      case "lte":
        return actual != null && actual <= Number(wanted)
      default:
        return false
    }
  }

  const actual = row.dimensions[filter.dimension]

  if (filter.dimension === "violated_rule") {
    const labels = row.violatedRuleLabels ?? []
    if (filter.op === "eq" && typeof wanted === "string") {
      const w = wanted.toLowerCase()
      return labels.some((l) => l.toLowerCase() === w)
    }
    if (filter.op === "in" && Array.isArray(wanted)) {
      const lower = wanted.map((v) => String(v).toLowerCase())
      return labels.some((l) => lower.includes(l.toLowerCase()))
    }
  }

  switch (filter.op) {
    case "eq":
      return dimensionEquals(row, filter.dimension, wanted)
    case "in":
      if (!Array.isArray(wanted)) return false
      return wanted.some((v) => dimensionEquals(row, filter.dimension, v))
    case "gte":
      return actual != null && Number(actual) >= Number(wanted)
    case "lte":
      return actual != null && Number(actual) <= Number(wanted)
    case "is_true":
      return (
        (filter.dimension === "after_prior_loss" && row.afterPriorLoss === true) ||
        (filter.dimension === "after_prior_win" && row.afterPriorWin === true) ||
        (filter.dimension === "early_exit" && row.earlyExit === true) ||
        (filter.dimension === "full_take_profit" && row.fullTakeProfit === true)
      )
    case "is_false":
      return (
        (filter.dimension === "after_prior_loss" && row.afterPriorLoss === false) ||
        (filter.dimension === "after_prior_win" && row.afterPriorWin === false) ||
        (filter.dimension === "early_exit" && row.earlyExit === false) ||
        (filter.dimension === "full_take_profit" && row.fullTakeProfit === false)
      )
    default:
      return false
  }
}

function applyFilters(
  population: AnalyticsTradeRecord[],
  filters: DynamicAnalyticsFilter[] | undefined
): AnalyticsTradeRecord[] {
  if (!filters?.length) return population
  return population.filter((row) => filters.every((f) => matchesFilter(row, f)))
}

function computeMetrics(
  rows: AnalyticsTradeRecord[],
  metricIds: AnalyticsMetricId[]
): Record<string, number | null> {
  const uniqueIds = [...new Set(rows.map((r) => r.tradeId))]
  const byId = new Map<string, AnalyticsTradeRecord>()
  for (const r of rows) {
    if (!byId.has(r.tradeId)) byId.set(r.tradeId, r)
  }
  const deduped = [...byId.values()]
  const priced = deduped.filter((r) => r.priced)
  const pnls = priced.flatMap((r) => (r.pnl != null ? [r.pnl] : []))
  const wins = pnls.filter((p) => p > 0).length
  const totalPnl = pnls.reduce((s, p) => s + p, 0)
  const avgPnl = priced.length ? totalPnl / priced.length : null
  const winRate = priced.length ? wins / priced.length : null
  const losses = pnls.filter((p) => p < 0)
  const winRateE = priced.length ? wins / priced.length : 0
  const lossRateE = priced.length ? losses.length / priced.length : 0
  const avgWin = wins
    ? pnls.filter((p) => p > 0).reduce((s, p) => s + p, 0) / wins
    : 0
  const avgLoss = losses.length
    ? losses.reduce((s, p) => s + p, 0) / losses.length
    : 0
  const expectancy = priced.length
    ? winRateE * avgWin + lossRateE * avgLoss
    : null

  const contracts = deduped.flatMap((r) =>
    r.contracts != null && Number.isFinite(r.contracts) ? [r.contracts] : []
  )
  const avgContracts = contracts.length
    ? contracts.reduce((s, v) => s + v, 0) / contracts.length
    : null

  const holdMins = deduped.flatMap((r) =>
    r.holdMinutes != null ? [r.holdMinutes] : []
  )
  const avgHold = holdMins.length
    ? holdMins.reduce((s, v) => s + v, 0) / holdMins.length
    : null

  const planned = deduped.flatMap((r) =>
    r.plannedRr != null ? [r.plannedRr] : []
  )
  const realized = deduped.flatMap((r) =>
    r.realizedRr != null ? [r.realizedRr] : []
  )
  const planTagged = deduped.filter((r) => r.followedPlan != null)
  const followed = planTagged.filter(
    (r) => r.followedPlan === "followed plan"
  ).length
  const earlyTagged = deduped.filter((r) => r.earlyExit != null)
  const early = earlyTagged.filter((r) => r.earlyExit === true).length

  const convictions = deduped.flatMap((r) =>
    r.convictionScore != null ? [r.convictionScore] : []
  )
  const executions = deduped.flatMap((r) =>
    r.executionScore != null ? [r.executionScore] : []
  )
  const ruleTagged = deduped.filter(
    (r) => r.ruleComplianceLabel && r.ruleComplianceLabel !== "rules unevaluated"
  )
  const ruleViolations = ruleTagged.filter(
    (r) => r.ruleComplianceLabel === "rule violation"
  ).length

  const grossProfit = pnls.filter((p) => p > 0).reduce((s, p) => s + p, 0)
  const grossLoss = pnls
    .filter((p) => p < 0)
    .reduce((s, p) => s + Math.abs(p), 0)
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : null

  const ddRows = deduped.map((r) => ({
    ...r.chronology,
    pnl: r.pnl,
  }))
  const maxDrawdown = computeMaxDrawdown(ddRows)

  const dollarRisks = deduped.flatMap((r) =>
    r.dollarRisk != null ? [r.dollarRisk] : []
  )
  const pointVals = deduped.flatMap((r) => (r.points != null ? [r.points] : []))
  const maxRrs = deduped.flatMap((r) =>
    r.maxRrReached != null ? [r.maxRrReached] : []
  )

  const out: Record<string, number | null> = {}

  for (const id of metricIds) {
    switch (id) {
      case "trade_count":
        out[id] = uniqueIds.length
        break
      case "priced_count":
        out[id] = priced.length
        break
      case "win_count":
        out[id] = wins
        break
      case "win_rate":
        out[id] = winRate
        break
      case "total_pnl":
        out[id] = priced.length ? totalPnl : null
        break
      case "avg_pnl":
        out[id] = avgPnl
        break
      case "expectancy":
        out[id] = expectancy
        break
      case "avg_planned_rr":
        out[id] = planned.length
          ? planned.reduce((s, v) => s + v, 0) / planned.length
          : null
        break
      case "avg_realized_rr":
        out[id] = realized.length
          ? realized.reduce((s, v) => s + v, 0) / realized.length
          : null
        break
      case "avg_contracts":
        out[id] = avgContracts
        break
      case "avg_hold_minutes":
        out[id] = avgHold
        break
      case "plan_adherence_rate":
        out[id] = planTagged.length ? followed / planTagged.length : null
        break
      case "early_exit_rate":
        out[id] = earlyTagged.length ? early / earlyTagged.length : null
        break
      case "avg_conviction":
        out[id] = convictions.length
          ? convictions.reduce((s, v) => s + v, 0) / convictions.length
          : null
        break
      case "avg_execution_rating":
        out[id] = executions.length
          ? executions.reduce((s, v) => s + v, 0) / executions.length
          : null
        break
      case "conviction_logged_rate":
        out[id] = deduped.length ? convictions.length / deduped.length : null
        break
      case "execution_logged_rate":
        out[id] = deduped.length ? executions.length / deduped.length : null
        break
      case "rule_violation_rate":
        out[id] = ruleTagged.length
          ? ruleViolations / ruleTagged.length
          : null
        break
      case "profit_factor":
        out[id] = priced.length ? profitFactor : null
        break
      case "max_drawdown":
        out[id] = priced.length ? maxDrawdown : null
        break
      case "avg_dollar_risk":
        out[id] = dollarRisks.length
          ? dollarRisks.reduce((s, v) => s + v, 0) / dollarRisks.length
          : null
        break
      case "avg_points":
        out[id] = pointVals.length
          ? pointVals.reduce((s, v) => s + v, 0) / pointVals.length
          : null
        break
      case "avg_max_rr_reached":
        out[id] = maxRrs.length
          ? maxRrs.reduce((s, v) => s + v, 0) / maxRrs.length
          : null
        break
      default:
        out[id] = null
    }
  }
  return out
}

function validateRequest(req: DynamicAnalyticsRequest): string[] {
  const errors: string[] = []
  const groupBy = req.groupBy ?? []
  if (groupBy.length > MAX_GROUP_DIMENSIONS) {
    errors.push(`groupBy supports at most ${MAX_GROUP_DIMENSIONS} dimensions.`)
  }
  for (const dim of groupBy) {
    if (!ALLOWED_DIMENSIONS.has(dim)) errors.push(`Unsupported groupBy dimension: ${dim}`)
  }
  for (const f of req.filters ?? []) {
    if (!ALLOWED_DIMENSIONS.has(f.dimension)) {
      errors.push(`Unsupported filter dimension: ${f.dimension}`)
    }
  }
  for (const m of req.metrics ?? []) {
    if (!ALLOWED_METRICS.includes(m)) {
      errors.push(`Unsupported metric: ${m}`)
    }
  }
  return errors
}

const DEFAULT_METRICS: AnalyticsMetricId[] = [
  "trade_count",
  "priced_count",
  "win_rate",
  "total_pnl",
  "avg_pnl",
  "avg_realized_rr",
]

export function executeDynamicAnalyticsQuery(
  population: AnalyticsTradeRecord[],
  request: DynamicAnalyticsRequest
): DynamicAnalyticsResult {
  const limitations: string[] = [...validateRequest(request)]
  const metricIds = request.metrics?.length
    ? request.metrics
    : DEFAULT_METRICS

  const groupBy = (request.groupBy ?? []).slice(0, MAX_GROUP_DIMENSIONS)
  const filtered = applyFilters(population, request.filters)
  const complement = population.filter(
    (row) => !filtered.some((f) => f.tradeId === row.tradeId)
  )

  const baseline = computeMetrics(population, metricIds)
  const compare =
    request.compareTo === "complement"
      ? computeMetrics(complement, metricIds)
      : undefined

  const minPriced = request.minPricedTrades ?? COMPARATIVE_MIN_PER_SIDE
  const limit = Math.min(request.limit ?? MAX_RESULT_GROUPS, MAX_RESULT_GROUPS)

  if (groupBy.length === 0) {
    const metrics = computeMetrics(filtered, metricIds)
  const rowLimitations: string[] = []
    if ((metrics.priced_count ?? 0) < minPriced) {
      rowLimitations.push(
        `Sample size below minimum (${minPriced} priced trades recommended).`
      )
    }
    return {
      scopeEligibleTrades: uniqueTradeCount(population),
      filteredTrades: uniqueTradeCount(filtered),
      pricedInFilter: metrics.priced_count ?? 0,
      groups: [
        {
          groupKey: "(filtered population)",
          groupLabels: {},
          metrics,
          limitations: rowLimitations,
        },
      ],
      baseline,
      compare,
      limitations,
      associationDisclaimer:
        "Associations only — not proof of causation. Missing fields excluded from denominators.",
    }
  }

  const buckets = new Map<string, AnalyticsTradeRecord[]>()
  const labelMaps = new Map<string, Record<string, string>>()

  for (const row of filtered) {
    const parts = groupBy.map((dim) => {
      const val = row.dimensions[dim] ?? "(not logged)"
      return `${dim}=${val}`
    })
    const key = parts.join("|")
    const labels: Record<string, string> = {}
    for (const dim of groupBy) {
      labels[dim] = row.dimensions[dim] ?? "(not logged)"
    }
    const bucket = buckets.get(key) ?? []
    bucket.push(row)
    buckets.set(key, bucket)
    labelMaps.set(key, labels)
  }

  const groups: DynamicAnalyticsGroupRow[] = [...buckets.entries()]
    .map(([key, rows]) => {
      const metrics = computeMetrics(rows, metricIds)
      const groupLimitations: string[] = []
      if ((metrics.priced_count ?? 0) < minPriced) {
        groupLimitations.push(
          `Low sample: ${metrics.priced_count ?? 0} priced trades (min ${minPriced} for strong claims).`
        )
      }
      return {
        groupKey: key,
        groupLabels: labelMaps.get(key) ?? {},
        metrics,
        limitations: groupLimitations,
      }
    })
    .sort(
      (a, b) =>
        (b.metrics.total_pnl ?? Number.NEGATIVE_INFINITY) -
        (a.metrics.total_pnl ?? Number.NEGATIVE_INFINITY)
    )
    .slice(0, limit)

  return {
    scopeEligibleTrades: uniqueTradeCount(population),
    filteredTrades: uniqueTradeCount(filtered),
    pricedInFilter: computeMetrics(filtered, ["priced_count"]).priced_count ?? 0,
    groups,
    baseline,
    compare,
    limitations,
    associationDisclaimer:
      "Associations only — not proof of causation. Missing journal/check-in fields are excluded from rate metrics.",
  }
}