import type { PsychologyCoachFacts } from "@/lib/psychology/reports/types"
import {
  buildSampleTradeRows,
  formatRulesBlock,
} from "@/lib/server/ai/tradingIntelligence/buildTradingIntelligenceBundle"
import {
  extractTickerCandidates,
  selectContextModules,
} from "@/lib/server/ai/tradingIntelligence/contextRouter"
import type {
  ComposedCoachContext,
  ContextModuleId,
  TradingIntelligenceBundle,
} from "@/lib/server/ai/tradingIntelligence/types"
import { knownPnl } from "@/lib/analytics/knownPnl"
import { resolvedScopeLabelForAI } from "@/lib/server/ai/aiPortfolioScopeLabels"
import { formatDashboardCoachAnalyticsForPrompt } from "@/lib/dashboardCoachAnalytics"
import { formatScopedEquityPerformanceForCoach } from "@/lib/server/ai/tradingIntelligence/equityContext"
import {
  formatRelevantTradeNotes,
  shouldIncludeTradeNotesModule,
} from "@/lib/server/ai/tradingIntelligence/tradeNoteRetrieval"
import { formatDailyCheckInTrendsForTradeCoach } from "@/lib/server/ai/tradingIntelligence/formatCheckInTrends"
import { buildAnchorRelativeComparisons } from "@/lib/server/ai/tradingIntelligence/buildAnchorRelativeComparisons"

function formatBaseline(bundle: TradingIntelligenceBundle, includeEquity: boolean): string {
  const p = bundle.performance
  const r = bundle.resolved
  const scopeNarrative = resolvedScopeLabelForAI(bundle.scope)
  return [
    `SCOPE: ${scopeNarrative}`,
    r.resolvedStartDate ? `Start: ${r.resolvedStartDate}` : "Start: (unbounded)",
    r.resolvedEndDate ? `End: ${r.resolvedEndDate}` : "End: (unbounded)",
    bundle.scope.scopeDescription
      ? `Comparison scope: ${bundle.scope.scopeDescription}`
      : "",
    `FULL-POPULATION PERFORMANCE (n=${p.tradeCount} trades, priced=${p.pricedCount}):`,
    p.winRate != null ? `Win rate: ${p.winRate}%` : "Win rate: n/a",
    `Net P&L: ${p.netPnL.toFixed(2)}`,
    p.profitFactor != null
      ? `Profit factor: ${p.profitFactor.toFixed(2)}`
      : "Profit factor: n/a",
    p.expectancy != null
      ? `Expectancy: $${p.expectancy.toFixed(2)}`
      : "Expectancy: n/a",
    `Max drawdown: $${p.maxDrawdown.toFixed(2)}`,
    p.avgRr != null ? `Average RR: ${p.avgRr.toFixed(2)}` : "Average RR: n/a",
    `Psychology baseline: win rate ${bundle.coachFacts.baseline.winRate != null ? (bundle.coachFacts.baseline.winRate * 100).toFixed(1) + "%" : "n/a"}, expectancy ${bundle.coachFacts.baseline.expectancy?.toFixed(2) ?? "n/a"}`,
    includeEquity
      ? formatScopedEquityPerformanceForCoach(bundle.rawTrades)
      : "",
  ]
    .filter(Boolean)
    .join("\n")
}

function formatCoverage(bundle: TradingIntelligenceBundle): string {
  const c = bundle.coverage
  return [
    "DATA COVERAGE:",
    `Eligible trades: ${c.eligibleTradeCount}`,
    `Matched check-in trading days: ${c.matchedCheckInDayCount}`,
    `Check-ins in range: ${c.checkInCountInScope}`,
    `Trades with confidence: ${c.tradesWithConfidence}`,
    `Trades with execution rating: ${c.tradesWithExecutionRating}`,
    `Trades with emotion: ${c.tradesWithEmotion}`,
    `Trades with plan adherence logged: ${c.tradesWithFollowedPlan}`,
    `Trades with mistake type: ${c.tradesWithMistake}`,
    ...c.limitations.map((l) => `Limitation: ${l}`),
    "Do not infer unavailable statistics from sampled rows.",
  ].join("\n")
}

function formatComparisons(facts: PsychologyCoachFacts, limit: number): string {
  const rows = facts.comparisons.slice(0, limit)
  if (rows.length === 0) return "PSYCHOLOGY COMPARISONS: insufficient data."
  return [
    "PSYCHOLOGY COMPARISONS (full-scope engine, correlation not causation):",
    ...rows.map(
      (row) =>
        `- [${row.id}] ${row.headline} · ${row.sampleLine} · reliability=${row.reliability}`
    ),
  ].join("\n")
}

function formatTopInsights(facts: PsychologyCoachFacts, limit: number): string {
  const rows = facts.topInsights.slice(0, limit)
  if (rows.length === 0) return ""
  return [
    "TOP INSIGHTS:",
    ...rows.map(
      (row) =>
        `- ${row.headline} (n=${row.sampleSize ?? "?"}, ${row.reliability ?? "unknown"})`
    ),
  ].join("\n")
}

function performanceBreakdowns(bundle: TradingIntelligenceBundle): string {
  const bySession = new Map<string, { n: number; net: number }>()
  for (const t of bundle.rawTrades) {
    const key = String(t.session ?? "").trim() || "(not logged)"
    const pnl = knownPnl(t.pnl)
    const cur = bySession.get(key) ?? { n: 0, net: 0 }
    cur.n += 1
    if (pnl != null) cur.net += pnl
    bySession.set(key, cur)
  }
  const lines = [...bySession.entries()]
    .sort((a, b) => b[1].net - a[1].net)
    .slice(0, 8)
    .map(([k, v]) => `  - ${k}: n=${v.n}, net P&L ${v.net.toFixed(2)}`)
  return `PERFORMANCE BREAKDOWNS (full scope):\nBy session:\n${lines.join("\n") || "  - (no data)"}`
}

function peerTradesForAnchor(
  bundle: TradingIntelligenceBundle,
  anchorTradeId: string | null | undefined
): string {
  if (!anchorTradeId) return ""
  const anchor = bundle.rawTrades.find((t) => String(t.id) === anchorTradeId)
  if (!anchor) return ""
  const ticker = String(anchor.ticker ?? "").toUpperCase()
  const strategy = String(anchor.strategy ?? "").trim()
  const peers = bundle.rawTrades.filter((t) => {
    if (String(t.id) === anchorTradeId) return false
    if (ticker && String(t.ticker ?? "").toUpperCase() === ticker) return true
    if (strategy && String(t.strategy ?? "").trim() === strategy) return true
    return false
  })
  const peerMetrics = peers.length
  const wins = peers.filter((t) => (knownPnl(t.pnl) ?? 0) > 0).length
  const priced = peers.filter((t) => knownPnl(t.pnl) != null).length
  const wr = priced > 0 ? ((wins / priced) * 100).toFixed(1) : "n/a"
  const net = peers.reduce((s, t) => s + (knownPnl(t.pnl) ?? 0), 0)
  const scopeNote =
    bundle.scope.scopeDescription?.trim() ||
    "scoped trade population (see SCOPE line above)"
  return [
    `PEER CONTEXT (same ticker/strategy, ${scopeNote}, excludes selected trade):`,
    `Ticker ${ticker || "n/a"} / strategy "${strategy || "n/a"}": n=${peerMetrics}, win rate ${wr}%, net P&L ${net.toFixed(2)}`,
    buildSampleTradeRows(bundle, {
      tradeIds: peers.slice(-15).map((t) => String(t.id ?? "")),
      cap: 15,
    }),
  ].join("\n\n")
}

export function composeCoachContext(input: {
  bundle: TradingIntelligenceBundle
  coach: "trade" | "portfolio" | "psychology"
  userQuestion: string
  priorUserText?: string
  anchorTradeId?: string | null
}): ComposedCoachContext {
  const modules = selectContextModules({
    userQuestion: input.userQuestion,
    priorUserText: input.priorUserText ?? "",
    coach: input.coach,
  })

  const questionBlob = `${input.priorUserText ?? ""}\n${input.userQuestion}`
  const includeEquity =
    /equity|drawdown|curve|cumulative|balance over time/i.test(questionBlob) ||
    input.coach === "portfolio"

  if (
    input.coach === "trade" ||
    shouldIncludeTradeNotesModule(input.userQuestion, input.priorUserText ?? "")
  ) {
    modules.add("trade_notes")
  }

  const parts: string[] = []
  const limitations = [...input.bundle.coverage.limitations]

  if (modules.has("baseline")) {
    parts.push(formatBaseline(input.bundle, includeEquity))
  }
  if (modules.has("coverage")) parts.push(formatCoverage(input.bundle))

  if (modules.has("dashboard_analytics")) {
    limitations.push(
      "DASHBOARD ANALYTICS sections list full-scope strategy, symbol, session, and setup performance. Do not claim missing breakdowns when those tables are present."
    )
    parts.push(
      formatDashboardCoachAnalyticsForPrompt(input.bundle.dashboardAnalytics, {
        detail:
          input.coach === "portfolio" || input.coach === "trade"
            ? "full"
            : "standard",
        includeHours:
          /hour|time of day|timing|when do i trade/i.test(
            `${input.priorUserText ?? ""}\n${input.userQuestion}`
          ) || input.coach === "portfolio" || input.coach === "trade",
      })
    )
  }

  if (modules.has("performance_breakdowns")) {
    parts.push(performanceBreakdowns(input.bundle))
  }

  if (modules.has("psychology_comparisons")) {
    parts.push(formatComparisons(input.bundle.coachFacts, 10))
    parts.push(formatTopInsights(input.bundle.coachFacts, 6))
  }

  if (modules.has("matched_days")) {
    parts.push(
      `MATCHED CHECK-IN DAYS: n=${input.bundle.report.matchedDayCount} (complete check-in + trade on same calendar day).`
    )
  }

  if (modules.has("cross_dimensional")) {
    parts.push(input.bundle.crossDimensionalText)
  }

  if (modules.has("trading_rules")) {
    parts.push(formatRulesBlock(input.bundle))
  }

  if (modules.has("streaks_discipline")) {
    const streak = input.bundle.coachFacts.guardrailFacts
    parts.push(
      `STREAK / DISCIPLINE GUARDRAILS: ${JSON.stringify(streak ?? {})}`
    )
  }

  if (modules.has("peer_trades")) {
    const peer = peerTradesForAnchor(
      input.bundle,
      input.anchorTradeId ?? input.bundle.anchorTradeId
    )
    if (peer) parts.push(peer)
  }

  if (modules.has("check_in_trends") && input.coach === "trade") {
    const anchorId = input.anchorTradeId ?? input.bundle.anchorTradeId
    const anchor = anchorId
      ? input.bundle.rawTrades.find((t) => String(t.id) === anchorId)
      : undefined
    if (anchor) {
      parts.push(
        formatDailyCheckInTrendsForTradeCoach({
          checkIns: input.bundle.checkIns,
          rawTrades: input.bundle.rawTrades,
          anchorTrade: anchor as Record<string, unknown>,
        })
      )
    }
  }

  if (modules.has("anchor_comparisons") && input.coach === "trade") {
    const anchorId = String(
      input.anchorTradeId ?? input.bundle.anchorTradeId ?? ""
    )
    const anchor = input.bundle.rawTrades.find((t) => String(t.id) === anchorId)
    if (anchor && anchorId) {
      parts.push(
        buildAnchorRelativeComparisons({
          anchor: anchor as Record<string, unknown>,
          anchorTradeId: anchorId,
          populationLabel:
            input.bundle.scope.scopeDescription ??
            "all accounts through entry",
          rows: input.bundle.rawTrades,
        })
      )
      const samePop = input.bundle.tradeAnalyticsPopulations?.find(
        (p) => p.id === "same_account_before_entry"
      )
      if (samePop) {
        const sameRows = input.bundle.rawTrades.filter((t) => {
          const acct = String(anchor.account_id ?? "")
          return acct && String(t.account_id ?? "") === acct
        })
        if (sameRows.length > 0) {
          parts.push(
            buildAnchorRelativeComparisons({
              anchor: anchor as Record<string, unknown>,
              anchorTradeId: anchorId,
              populationLabel: samePop.scopeDescription,
              rows: sameRows as typeof input.bundle.rawTrades,
            })
          )
        }
      }
    }
  }

  if (modules.has("trade_notes")) {
    parts.push(
      formatRelevantTradeNotes(input.bundle, {
        userQuestion: input.userQuestion,
        priorUserText: input.priorUserText,
        anchorTradeId:
          input.anchorTradeId ?? input.bundle.anchorTradeId ?? null,
        limit: input.coach === "trade" ? 10 : 14,
      })
    )
  }

  if (
    input.coach === "trade" &&
    input.bundle.tradeAnalyticsPopulations?.length
  ) {
    parts.push(
      [
        "TRADE AI ANALYTICS POPULATIONS (for compute_trading_analytics population param):",
        ...input.bundle.tradeAnalyticsPopulations.map(
          (p) =>
            `- ${p.id}: ${p.label} — ${p.scopeDescription} (n=${p.analyticsRecords.length} trades in tool population).`
        ),
      ].join("\n")
    )
  }

  let sampleRowBlock = ""
  if (modules.has("sample_rows") || extractTickerCandidates(input.userQuestion).length) {
    const tickers = extractTickerCandidates(input.userQuestion)
    sampleRowBlock = buildSampleTradeRows(input.bundle, {
      tickers: tickers.length ? tickers : undefined,
      cap: 25,
    })
    limitations.push(
      "Targeted trade rows are samples for illustration; authoritative metrics are in full-population sections above."
    )
  }

  return {
    authorityBlock: parts.filter(Boolean).join("\n\n"),
    limitations,
    sampleRowBlock,
    activeModules: [...modules] as ContextModuleId[],
  }
}

export function coachFactsForPsychologyPrompt(
  bundle: TradingIntelligenceBundle
): PsychologyCoachFacts {
  return bundle.coachFacts
}