import type { PsychologySampleReliability } from "../psychology/reports/types.ts"
import type { TraderDailyCheckIn } from "../dailyCheckIn/types.ts"

export type ScorecardCategoryId =
  | "consistency"
  | "risk"
  | "discipline"
  | "psychology"

export type ScorecardReliability = PsychologySampleReliability

export type ScorecardSubMetric = {
  id: string
  label: string
  value: string
  explanation: string
  sampleSize: number
  sampleLabel: string
}

export type ScorecardCategoryResult = {
  id: ScorecardCategoryId
  title: string
  weight: number
  /** null when insufficient data to score fairly */
  score: number | null
  coveragePercent: number
  reliability: ScorecardReliability
  eligible: boolean
  subMetrics: ScorecardSubMetric[]
  strengths: string[]
  weaknesses: string[]
  dataGaps: string[]
}

export type ScorecardOverallContribution = {
  id: ScorecardCategoryId
  title: string
  score: number
  /** Design weight before renormalization (0–1). */
  nominalWeight: number
  /** Share of the composite after renormalization (0–1). */
  effectiveWeight: number
}

export type ScorecardOverallResult = {
  score: number | null
  status: "ready" | "building" | "unavailable"
  statusMessage: string
  coveragePercent: number
  reliability: ScorecardReliability
  tradeCount: number
  tradingDayCount: number
  /** Categories included in the overall score, with effective weights. */
  contributions: ScorecardOverallContribution[]
  /** Nominal weight sum (0–1) of categories that contributed — below 1 means partial composite. */
  nominalWeightIncluded: number
}

export type ScorecardAdherenceReadout = {
  id: "plan_overall" | "plan_after_loss" | "check_in"
  label: string
  /** Ready percent, such as "72%". */
  value: string | null
  /** Progress while a score is locked, such as "2 of 3 tagged trades". */
  pending: string | null
  /** Readable sample shown once when the percent is ready. */
  sample: string | null
}

export type ScorecardInsight = {
  id: string
  text: string
}

export type ScorecardResult = {
  scopeLabel: string
  generatedAtMs: number
  overall: ScorecardOverallResult
  categories: ScorecardCategoryResult[]
  adherence: ScorecardAdherenceReadout[]
  insights: ScorecardInsight[]
}

export type ScorecardTrade = {
  id: string
  pnl: number
  rr: number | null
  maxRrReached: number | null
  realizedRr: number | null
  followedPlan: boolean | null
  mistakeType: string | null
  confidence: number | null
  executionRating: number | null
  emotion: string | null
  entryTimeMs: number
  /** Dashboard futures session day (6 PM ET rollover). */
  tradingDayKey: string | null
  /** Futures trading-day key (6 PM ET); check-in match uses Psychology resolver. */
  psychologyDayKey: string | null
}

export type ScorecardAnalyticsContext = {
  periodTradingDayCount: number
  maxDrawdown: number
  avgWin: number
  avgLoss: number
  totalTrades: number
  /** Win rate after 3 consecutive losses (0–1), if detectable */
  postTripleLossWinRate: number | null
}

export type ScorecardBuildInput = {
  scopeLabel: string
  trades: readonly ScorecardTrade[]
  checkIns: readonly TraderDailyCheckIn[]
  analytics: ScorecardAnalyticsContext
}

export const SCORECARD_CATEGORY_WEIGHTS: Record<ScorecardCategoryId, number> = {
  consistency: 0.25,
  risk: 0.25,
  discipline: 0.2,
  psychology: 0.3,
}

/** Early overall score. Counts trades inside the selected timeframe. */
export const SCORECARD_MIN_TRADES_OVERALL = 3
/** Early overall score. Counts trading days inside the selected timeframe. */
export const SCORECARD_MIN_TRADING_DAYS_OVERALL = 1
