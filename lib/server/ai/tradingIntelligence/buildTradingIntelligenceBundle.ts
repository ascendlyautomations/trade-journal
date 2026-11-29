import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import { knownPnl } from "@/lib/analytics/knownPnl"
import { averageRrFromTrades } from "@/lib/tradeRr"
import { computeMaxDrawdown } from "@/lib/dashboardMaxDrawdown"
import { compareDashboardTradesChronological } from "@/lib/dashboardTradeDate"
import { loadTradingPreferenceBundle } from "@/lib/analytics/tradingPreferencesStore"
import type { PreferenceRuleContext } from "@/lib/analytics/preferenceCompliance"
import { isCompleteCheckIn } from "@/lib/dailyCheckIn/validation"
import { fetchPsychologyCheckInsForCoach } from "@/lib/server/dailyCheckIn/fetchPsychologyCheckInsForCoach"
import { buildMatchedTradingDays } from "@/lib/psychology/matchedTradingDays"
import { buildPsychologyAnalyticsReport } from "@/lib/psychology/reports/engine"
import { buildPsychologyCoachFacts } from "@/lib/psychology/reports/facts"
import { mapPsychologyReportTrade } from "@/lib/psychology/reports/journalTrades"
import { mergeResolvedScope } from "@/lib/server/ai/aiPortfolioScopeResolve"
import { resolvedScopeLabelForAI } from "@/lib/server/ai/aiPortfolioScopeLabels"
import { fetchAllPortfolioTrades } from "@/lib/server/ai/aiPortfolioTradeQuery"
import {
  formatTradingRulesContextBlock,
  loadTradingRulesAnalyticsForUser,
} from "@/lib/server/ai/aiTradingRulesContext"
import { resolveDashboardTradeDate } from "@/lib/dashboardTradeDate"
import { buildCrossDimensionalAnalyticsText } from "@/lib/server/ai/tradingIntelligence/crossDimensionalAnalytics"
import { buildDashboardCoachAnalytics } from "@/lib/dashboardCoachAnalytics"
import type {
  IntelligenceCoverage,
  PerformanceBaseline,
  TradingIntelligenceBundle,
  TradingIntelligenceScope,
} from "@/lib/server/ai/tradingIntelligence/types"

type Db = SupabaseClient<Database>

function computeProfitFactor(trades: Record<string, unknown>[]): number | null {
  const priced = trades.flatMap((t) => {
    const pnl = knownPnl(t.pnl)
    return pnl == null ? [] : [pnl]
  })
  const grossProfit = priced.filter((p) => p > 0).reduce((s, p) => s + p, 0)
  const grossLoss = priced
    .filter((p) => p < 0)
    .reduce((s, p) => s + Math.abs(p), 0)
  if (grossLoss === 0) return null
  return grossProfit / grossLoss
}

function computeExpectancy(trades: Record<string, unknown>[]): number | null {
  const priced = trades.flatMap((t) => {
    const pnl = knownPnl(t.pnl)
    return pnl == null ? [] : [pnl]
  })
  if (priced.length === 0) return null
  const wins = priced.filter((p) => p > 0)
  const losses = priced.filter((p) => p < 0)
  const winRate = wins.length / priced.length
  const lossRate = losses.length / priced.length
  const avgWin = wins.length ? wins.reduce((s, p) => s + p, 0) / wins.length : 0
  const avgLoss = losses.length
    ? losses.reduce((s, p) => s + p, 0) / losses.length
    : 0
  return winRate * avgWin + lossRate * avgLoss
}

function performanceFromTrades(
  trades: Record<string, unknown>[]
): PerformanceBaseline {
  const priced = trades.filter((t) => knownPnl(t.pnl) != null)
  const pnls = priced.map((t) => knownPnl(t.pnl) as number)
  const wins = pnls.filter((p) => p > 0).length
  const winRate =
    priced.length > 0 ? ((wins / priced.length) * 100).toFixed(1) : null
  return {
    pricedCount: priced.length,
    tradeCount: trades.length,
    winRate,
    netPnL: pnls.reduce((s, p) => s + p, 0),
    profitFactor: computeProfitFactor(trades),
    expectancy: computeExpectancy(trades),
    maxDrawdown: computeMaxDrawdown(trades),
    avgRr: averageRrFromTrades(trades),
  }
}

export function filterHistoryBeforeTrades(
  trades: Record<string, unknown>[],
  beforeMs: number | null | undefined
): Record<string, unknown>[] {
  if (beforeMs == null || !Number.isFinite(beforeMs)) return trades
  return trades.filter((t) => {
    const at = resolveDashboardTradeDate(t)?.getTime()
    if (at == null) return true
    return at <= beforeMs
  })
}

function buildCoverage(
  trades: Record<string, unknown>[],
  matchedDayCount: number,
  checkInsInRange: number,
  limitations: string[]
): IntelligenceCoverage {
  return {
    eligibleTradeCount: trades.length,
    pricedTradeCount: trades.filter((t) => knownPnl(t.pnl) != null).length,
    matchedCheckInDayCount: matchedDayCount,
    checkInCountInScope: checkInsInRange,
    tradesWithConfidence: trades.filter(
      (t) => t.confidence != null && Number(t.confidence) > 0
    ).length,
    tradesWithExecutionRating: trades.filter(
      (t) => t.execution_rating != null && Number(t.execution_rating) > 0
    ).length,
    tradesWithEmotion: trades.filter(
      (t) => typeof t.emotion === "string" && t.emotion.trim()
    ).length,
    tradesWithFollowedPlan: trades.filter((t) => t.followed_plan != null).length,
    tradesWithMistake: trades.filter(
      (t) => typeof t.mistake_type === "string" && t.mistake_type.trim()
    ).length,
    limitations,
  }
}

export async function assembleTradingIntelligenceBundle(
  db: Db,
  userId: string,
  scope: TradingIntelligenceScope,
  rawTrades: Record<string, unknown>[],
  options?: {
    anchorTradeId?: string | null
    scopeFingerprint?: string
    baseLimitations?: string[]
  }
): Promise<TradingIntelligenceBundle> {
  const limitations = [...(options?.baseLimitations ?? [])]
  const resolved = mergeResolvedScope(scope)

  const psychologyTrades = rawTrades
    .map((row) => mapPsychologyReportTrade(row))
    .filter((row): row is NonNullable<typeof row> => row != null)

  const checkInLoad = await fetchPsychologyCheckInsForCoach(
    db,
    userId,
    rawTrades,
    resolved
  )
  const checkIns = checkInLoad.checkIns
  if (checkInLoad.status === "error") {
    limitations.push(
      `Daily check-ins could not be loaded (${checkInLoad.error ?? "unknown"}).`
    )
  } else if (
    checkInLoad.status === "empty" &&
    checkInLoad.tradeDayKeys.length > 0
  ) {
    limitations.push(
      "No daily check-ins matched trading days in this scope (log check-ins on days you trade)."
    )
  }

  const preferencesBundle = await loadTradingPreferenceBundle(db, userId)
  const preferences: PreferenceRuleContext = {
    revisions: preferencesBundle.revisions,
    global: preferencesBundle.global,
    overrides: preferencesBundle.overrides,
  }

  const report = buildPsychologyAnalyticsReport(
    psychologyTrades,
    checkIns,
    new Date(),
    preferences
  )

  const fingerprint =
    options?.scopeFingerprint ??
    `${userId}:${resolved.scopeLabel}:${rawTrades.length}:${rawTrades[0]?.id ?? ""}`

  const coachFacts = buildPsychologyCoachFacts(
    report,
    psychologyTrades,
    checkIns,
    new Date(),
    preferences,
    {
      label: resolvedScopeLabelForAI(scope),
      fingerprint,
    }
  )

  let rulesAnalytics = null
  try {
    rulesAnalytics = await loadTradingRulesAnalyticsForUser(
      db,
      userId,
      rawTrades
    )
  } catch {
    limitations.push("Trading rules analytics failed to load.")
  }

  const matchedDays = buildMatchedTradingDays(
    psychologyTrades,
    checkIns.filter(isCompleteCheckIn)
  )

  const crossDimensionalText = buildCrossDimensionalAnalyticsText({
    psychologyTrades,
    rawRows: rawTrades,
    matchedDays,
    checkIns,
    preferences,
  })

  const performance = performanceFromTrades(rawTrades)

  const coverage = buildCoverage(
    rawTrades,
    report.matchedDayCount,
    checkIns.length,
    limitations
  )

  const dashboardAnalytics = buildDashboardCoachAnalytics(
    rawTrades as import("@/lib/dashboardCoachAnalytics").CoachTradeRow[]
  )

  return {
    scope,
    resolved,
    rawTrades,
    checkIns,
    report,
    coachFacts,
    rulesAnalytics,
    performance,
    coverage,
    crossDimensionalText,
    dashboardAnalytics,
    anchorTradeId: options?.anchorTradeId ?? null,
  }
}

export async function buildTradingIntelligenceBundle(
  db: Db,
  userId: string,
  scope: TradingIntelligenceScope,
  options?: {
    anchorTradeId?: string | null
    scopeFingerprint?: string
  }
): Promise<TradingIntelligenceBundle> {
  const limitations: string[] = []
  const resolved = mergeResolvedScope(scope)

  const { trades: fetched, error } = await fetchAllPortfolioTrades(
    db,
    userId,
    scope
  )
  if (error) limitations.push(`Trade query failed: ${error}`)

  let rawTrades = fetched
  if (scope.historyBeforeEntryMs != null) {
    rawTrades = filterHistoryBeforeTrades(
      rawTrades,
      scope.historyBeforeEntryMs
    )
    limitations.push(
      `Historical analytics exclude trades after the selected trade's entry time (no future data in comparisons).`
    )
  }

  return assembleTradingIntelligenceBundle(db, userId, scope, rawTrades, {
    anchorTradeId: options?.anchorTradeId,
    scopeFingerprint: options?.scopeFingerprint,
    baseLimitations: limitations,
  })
}

export function formatRulesBlock(
  bundle: TradingIntelligenceBundle
): string {
  if (!bundle.rulesAnalytics) return "TRADING RULES: unavailable."
  return formatTradingRulesContextBlock(bundle.rulesAnalytics)
}

export function buildSampleTradeRows(
  bundle: TradingIntelligenceBundle,
  options: {
    tradeIds?: string[]
    tickers?: string[]
    cap?: number
  }
): string {
  const cap = options.cap ?? 40
  const header =
    "id,date,ticker,direction,pnl,confidence,execution_rating,followed_plan,mistake_type,emotion,session,strategy,top_confluences,psychology_notes,public_description"
  const wantIds = new Set(options.tradeIds ?? [])
  const wantTickers = new Set((options.tickers ?? []).map((t) => t.toUpperCase()))

  let rows = [...bundle.rawTrades].sort(compareDashboardTradesChronological)
  if (wantIds.size > 0) {
    rows = rows.filter((t) => wantIds.has(String(t.id ?? "")))
  } else if (wantTickers.size > 0) {
    rows = rows.filter((t) =>
      wantTickers.has(String(t.ticker ?? "").toUpperCase())
    )
  } else {
    rows = rows.slice(-Math.min(cap, 25))
  }
  rows = rows.slice(0, cap)

  const csvEscape = (value: unknown): string => {
    const raw = value == null ? "" : String(value)
    if (raw.includes(",") || raw.includes('"') || raw.includes("\n")) {
      return `"${raw.replace(/"/g, '""')}"`
    }
    return raw
  }

  const lines = rows.map((t) =>
    [
      t.id,
      t.trade_date ?? t.date ?? "",
      t.ticker,
      t.direction,
      t.pnl,
      t.confidence,
      t.execution_rating,
      t.followed_plan,
      t.mistake_type,
      t.emotion,
      t.session,
      t.strategy,
      t.top_confluences,
      t.psychology_notes,
    ]
      .map(csvEscape)
      .join(",")
  )

  return [
    "TARGETED TRADE ROWS (illustrative records only, not population totals):",
    header,
    ...lines,
    `Row count shown: ${lines.length} of ${bundle.rawTrades.length} eligible.`,
  ].join("\n")
}