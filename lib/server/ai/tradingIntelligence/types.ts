import type { AiPortfolioScope } from "@/lib/server/ai/aiConversationTypes"
import type { TradePopulationId } from "@/lib/server/ai/tradingIntelligence/tradePopulationIds"
import type { AnalyticsTradeRecord } from "@/lib/server/ai/tradingIntelligence/dynamicAnalytics/preparePopulation"
import type { TradingRulesComplianceAnalytics } from "@/lib/analytics/tradingRulesComplianceAnalytics"
import type { TraderDailyCheckIn } from "@/lib/dailyCheckIn/types"
import type { PsychologyAnalyticsReport } from "@/lib/psychology/reports/types"
import type { PsychologyCoachFacts } from "@/lib/psychology/reports/types"
import type { ResolvedPortfolioScope } from "@/lib/server/ai/aiPortfolioScopeResolve"
import type { DashboardPortfolioTradeRow } from "@/lib/server/ai/dashboardPortfolioTradeFilters"
import type { DashboardCoachAnalytics } from "@/lib/dashboardCoachAnalytics"

export type TradingIntelligenceScope = AiPortfolioScope & {
  /** Individual Trade AI: only include trades at or before this entry timestamp. */
  historyBeforeEntryMs?: number | null
  scopeDescription?: string | null
}

export type IntelligenceCoverage = {
  eligibleTradeCount: number
  pricedTradeCount: number
  matchedCheckInDayCount: number
  checkInCountInScope: number
  tradesWithConfidence: number
  tradesWithExecutionRating: number
  tradesWithEmotion: number
  tradesWithFollowedPlan: number
  tradesWithMistake: number
  limitations: string[]
}

export type PerformanceBaseline = {
  winRate: string | null
  netPnL: number
  profitFactor: number | null
  expectancy: number | null
  maxDrawdown: number
  avgRr: number | null
  tradeCount: number
  pricedCount: number
}

export type TradeAnalyticsPopulation = {
  id: TradePopulationId
  label: string
  scopeDescription: string
  analyticsRecords: AnalyticsTradeRecord[]
}

export type TradingIntelligenceBundle = {
  scope: TradingIntelligenceScope
  resolved: ResolvedPortfolioScope
  rawTrades: DashboardPortfolioTradeRow[]
  checkIns: TraderDailyCheckIn[]
  report: PsychologyAnalyticsReport
  coachFacts: PsychologyCoachFacts
  rulesAnalytics: TradingRulesComplianceAnalytics | null
  performance: PerformanceBaseline
  coverage: IntelligenceCoverage
  crossDimensionalText: string
  dashboardAnalytics: DashboardCoachAnalytics
  anchorTradeId?: string | null
  /** Individual Trade AI only — extra tool/query populations. */
  tradeAnalyticsPopulations?: TradeAnalyticsPopulation[]
}

export type ContextModuleId =
  | "baseline"
  | "coverage"
  | "performance_breakdowns"
  | "psychology_comparisons"
  | "matched_days"
  | "cross_dimensional"
  | "trading_rules"
  | "streaks_discipline"
  | "peer_trades"
  | "sample_rows"
  | "dashboard_analytics"
  | "trade_notes"
  | "check_in_trends"
  | "anchor_comparisons"

export type ComposedCoachContext = {
  authorityBlock: string
  limitations: string[]
  sampleRowBlock: string
  activeModules: ContextModuleId[]
}