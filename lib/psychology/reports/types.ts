import type { TraderDailyCheckIn } from "../../dailyCheckIn/types.ts"

export const PSYCHOLOGY_REPORT_TEMPLATES = [
  "weekly",
  "monthly",
  "sleepPerformance",
  "discipline",
  "emotions",
  "afterLosses",
  "mentalState",
  "tradeFrequency",
] as const

export type PsychologyReportTemplate = (typeof PSYCHOLOGY_REPORT_TEMPLATES)[number]

export type PsychologyReportPeriodRef = {
  template: PsychologyReportTemplate
  periodID: string
}

export type PsychologySampleReliability =
  | "insufficient"
  | "earlySignal"
  | "developing"
  | "strong"

export type PsychologyInsightCategory =
  | "sleep"
  | "mentalState"
  | "conviction"
  | "discipline"
  | "emotion"
  | "afterLosses"
  | "tradeFrequency"
  | "combined"

export type PsychologyGroupMetrics = {
  tradeCount: number
  winCount: number
  lossCount: number
  winRate: number | null
  totalPnL: number
  averagePnL: number | null
  expectancy: number | null
  averageRR: number | null
  profitFactor: number | null
  reliability: PsychologySampleReliability
}

export type PsychologyInsightCard = {
  id: string
  category: PsychologyInsightCategory
  sectionTitle: string
  headline: string
  detail: string
  sampleSize: number
  reliability: PsychologySampleReliability
  rankingScore: number
}

export type PsychologyAnalyticsGroupRow = {
  id: string
  label: string
  metrics: PsychologyGroupMetrics
  highlight: boolean
}

export type PsychologyAnalyticsSection = {
  id: string
  title: string
  subtitle: string | null
  groups: PsychologyAnalyticsGroupRow[]
  footnote: string | null
}

export type PsychologyAnalyticsReport = {
  generatedAt: number
  baseline: PsychologyGroupMetrics
  dashboardCards: PsychologyInsightCard[]
  sections: PsychologyAnalyticsSection[]
  enrichedTradeCount: number
  /** Trades that found any check-in on their Eastern calendar date. */
  checkInMatchedTradeCount: number
  /** Unique Eastern calendar dates with a complete check-in and at least one trade. */
  matchedDayCount: number
}

export type PsychologyReportTrade = {
  id: string
  entryAtMs: number
  entry_time: string
  exit_time?: string | null
  trade_date?: string | null
  date?: string | null
  created_at?: string | null
  pnl: number | null
  rr: number | null
  realizedRr?: number | null
  mode?: string | null
  account_type?: string | null
  accountId?: string | null
  emotion: string | null
  confidence: number | null
  followedPlan: boolean | null
  executionRating: number | null
  mistakeType: string | null
}

export type PsychologyEnrichedTrade = {
  trade: PsychologyReportTrade
  dailyCheckIn: TraderDailyCheckIn | null
  consecutiveLossesBefore: number
  consecutiveWinsBefore: number
  tradeNumberInDay: number
  previousTradeWasLoss: boolean
}

export type PsychologyReportCheckInSummary = {
  checkInCount: number
  averageSleepHours: number | null
  averageSleepQuality: number | null
  averageMorningRating: number | null
  averageStress: number | null
  averageEnergy: number | null
  averageFocus: number | null
}

export type PsychologyReportTradingPsychology = {
  followedPlanRate: number | null
  averageConviction: number | null
  mostCommonEmotion: string | null
  fomoTradeCount: number
  frustratedTradeCount: number
  averageExecutionRating: number | null
}

export type PsychologyReportBehaviorSummary = {
  averageTradesPerDay: number | null
  afterTwoLossesWinRate: number | null
  afterTwoLossesBaselineWinRate: number | null
  earlyTradeAvgPnL: number | null
  lateTradeAvgPnL: number | null
  afterLossLabel?: string | null
  earlyLabel?: string | null
  lateLabel?: string | null
}

export type PsychologyReportComparison = {
  headline: string
  detail: string
  reliability: string
}

export type PsychologyReportMetricRow = {
  label: string
  value: string
}

export type PsychologyReportSection = {
  id: string
  title: string
  subtitle: string | null
  bullets: string[]
  metrics: PsychologyReportMetricRow[]
}

export type PsychologyReport = {
  periodRef: PsychologyReportPeriodRef
  reportID: string
  title: string
  dateRangeLabel: string
  periodStartIso: string
  periodEndIso: string
  generatedAt: number
  factsHash: string
  checkInSummary: PsychologyReportCheckInSummary
  tradingPsychology: PsychologyReportTradingPsychology
  behavior: PsychologyReportBehaviorSummary
  performance: PsychologyGroupMetrics
  comparisons: PsychologyReportComparison[]
  doingWell: string[]
  watchItems: string[]
  sections: PsychologyReportSection[]
}

export type PsychologyCoachFactInsight = {
  id: string
  category: string
  headline: string
  detail: string
  sampleSize: number
  reliability: string
  winRate?: number | null
  averagePnL?: number | null
  expectancy?: number | null
}

export type PsychologyCoachTrendFact = {
  id: string
  headline: string
  detail: string
  recentSampleSize: number
  priorSampleSize: number
  reliability: string
}

export type PsychologyCoachGuardrailFacts = {
  consecutiveLossCheckpoint: number | null
  consecutiveLossWinRateAfter: number | null
  consecutiveLossBaselineWinRate: number | null
  lowSleepHoursThreshold: number | null
  lowSleepExpectancy: number | null
  maxTradesDaySoftLimit: number | null
  lateTradeAveragePnL: number | null
  earlyTradeAveragePnL: number | null
  /** True only when lower stress actually beat higher stress. */
  highStressWeaker: boolean
  /** True only when higher focus actually beat lower focus. */
  lowFocusWeaker: boolean
  personalLossPause?: boolean
  personalTradeCap?: boolean
}

export type PsychologyCoachComparisonSide = {
  label: string
  sampleLabel: string
  tradeCount: number
  winRate: number | null
  averagePnL: number | null
  expectancy: number | null
  reliability: PsychologySampleReliability
  highlight: boolean
}

export type PsychologyCoachComparisonFact = {
  id: string
  category: string
  title: string
  headline: string
  suggestion: string
  sampleLine: string
  reliability: PsychologySampleReliability
  favorableSide: string
  left: PsychologyCoachComparisonSide
  right: PsychologyCoachComparisonSide
}

export type PsychologyCoachFacts = {
  generatedAt: number
  factsHash: string
  scope: { label: string; fingerprint: string }
  reportMeta: {
    enrichedTradeCount: number
    checkInMatchedTradeCount: number
    matchedDayCount: number
  }
  baseline: {
    tradeCount: number
    winRate: number | null
    expectancy: number | null
    averagePnL: number | null
    reliability: PsychologySampleReliability
  }
  comparisons: PsychologyCoachComparisonFact[]
  topInsights: PsychologyCoachFactInsight[]
  combinedPatterns: PsychologyCoachFactInsight[]
  trends: PsychologyCoachTrendFact[]
  checkInAggregates: {
    matchedDayCount: number
    averageSleepHours: number | null
    averageStress: number | null
    averageMood: number | null
    averageConfidence: number | null
    averageEnergy: number | null
    averageFocus: number | null
  }
  tradingRulesCompliance: {
    adherencePercent: number | null
    evaluated: number
    followed: number
    violated: number
    topViolationRules: Array<{
      ruleId: string
      ruleLabel: string
      violationCount: number
      followedWinRate: number | null
      violatedWinRate: number | null
    }>
  } | null
  deterministicCoach: {
    overview: string
    doingWell: string[]
    watchItems: string[]
    recommendations: string[]
  }
  guardrailFacts: PsychologyCoachGuardrailFacts
  dataGaps: string[]
  hasMinimumData: boolean
  scopeTradePsychology: {
    averageConviction: number | null
    averageExecutionRating: number | null
    planAdherencePercent: number | null
    psychologyCoveragePercent: number
  }
  behavioralPatterns: PsychologyCoachFactInsight[]
}

export const EMPTY_PSYCHOLOGY_METRICS: PsychologyGroupMetrics = {
  tradeCount: 0,
  winCount: 0,
  lossCount: 0,
  winRate: null,
  totalPnL: 0,
  averagePnL: null,
  expectancy: null,
  averageRR: null,
  profitFactor: null,
  reliability: "insufficient",
}
