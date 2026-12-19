import type { DashboardV2HeroPerformanceProps } from "@/app/components/dashboard/v2/DashboardV2HeroPerformance"
import type { HoldTimeStats } from "@/lib/dashboardHoldTimeStats"
import type { PsychologyCoachSummary } from "@/lib/psychology/reports/coach"
import type { ScorecardResult } from "@/lib/scorecard/types"

const emptyHoldTime: HoldTimeStats = {
  tradesWithDuration: 0,
  avgHoldSeconds: null,
  winningAvgHoldSeconds: null,
  losingAvgHoldSeconds: null,
  fastestWinner: null,
  longestWinner: null,
  fastestLoser: null,
  longestLoser: null,
  hasDurationData: false,
}

export function dashboardHeroShowcaseProps(
  totalPnL: number,
): DashboardV2HeroPerformanceProps {
  return {
    isPro: true,
    deferredSectionsReady: false,
    timeframeLabel: "Last 30 days",
    totalTrades: 128,
    totalPnL,
    winRate: 62.4,
    profitFactor: 1.42,
    avgRR: 2.1,
    avgMaxRrReached: 1.8,
    expectancyData: { expectancy: totalPnL > 0 ? 42.5 : -12 },
    avgWin: 285,
    avgLoss: -165,
    bestTrade: 1240,
    biggestLoss: -620,
    worstDay: -890,
    periodTradingDayCount: 18,
    showEquity: false,
    equityData: [],
    holdTimeStats: emptyHoldTime,
    maxDrawdown: -2400,
    showDrawdown: true,
  }
}

export function scorecardShowcaseResult(overallScore: number | null): ScorecardResult {
  return {
    scopeLabel: "Showcase scope",
    generatedAtMs: Date.now(),
    overall: {
      score: overallScore,
      status: overallScore == null ? "building" : "ready",
      statusMessage: overallScore == null ? "Building score" : "Ready",
      coveragePercent: overallScore == null ? 40 : 88,
      reliability: overallScore == null ? "insufficient" : "developing",
      tradeCount: overallScore == null ? 2 : 48,
      tradingDayCount: overallScore == null ? 1 : 12,
      contributions: [],
      nominalWeightIncluded: overallScore == null ? 0 : 1,
    },
    categories: [],
    adherence: [],
    insights: overallScore != null ? [{ id: "1", text: "Win rate stable on planned sessions." }] : [],
  }
}

export const psychologyShowcaseSummary: PsychologyCoachSummary = {
  title: "Psychology coach summary",
  overview: "Sleep quality correlates with calmer entries in this showcase fixture.",
  doingWell: ["Pre-market routine logged 5 of 7 sessions."],
  watchItems: ["Elevated size after two quick wins."],
  recommendations: ["Cap risk after consecutive wins for one week."],
}