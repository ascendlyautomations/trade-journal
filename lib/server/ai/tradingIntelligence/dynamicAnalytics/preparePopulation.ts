import { knownPnl } from "@/lib/analytics/knownPnl"
import { analyticsModeEffective } from "@/lib/analytics/analyticsModeEffective"
import { easternHour } from "@/lib/analytics/knownPnl"
import { getTradingWeekday } from "@/lib/formatDate"
import { resolveTradeDurationSeconds } from "@/lib/dashboardHoldTimeStats"
import {
  resolveDashboardTradeTimeSource,
  type DashboardTradeDateFields,
} from "@/lib/dashboardTradeDate"
import { enrichPsychologyTrades, resolveSleepBand } from "@/lib/psychology/reports/enrich"
import { mapPsychologyReportTrade } from "@/lib/psychology/reports/journalTrades"
import { perTradeRuleComplianceIndex } from "@/lib/analytics/tradingRulesComplianceAnalytics"
import type { TradingIntelligenceBundle } from "@/lib/server/ai/tradingIntelligence/types"
import type { AnalyticsDimensionId } from "@/lib/server/ai/tradingIntelligence/dynamicAnalytics/types"

export type AnalyticsTradeRecord = {
  tradeId: string
  priced: boolean
  pnl: number | null
  win: boolean | null
  strategy: string | null
  session: string | null
  ticker: string | null
  direction: string | null
  weekday: string | null
  tradingHourEt: number | null
  holdMinutes: number | null
  convictionBand: string | null
  executionBand: string | null
  emotion: string | null
  mistakeType: string | null
  followedPlan: string | null
  sleepHoursBand: string | null
  sleepQualityBand: string | null
  stressBand: string | null
  confluenceTags: string[]
  accountMode: string | null
  tradeMode: string | null
  positionSizeBand: string | null
  plannedRr: number | null
  realizedRr: number | null
  plannedRrBand: string | null
  realizedRrBand: string | null
  earlyExit: boolean | null
  afterPriorLoss: boolean
  consecutiveLossesBefore: number
  consecutiveWinsBefore: number
  afterPriorWin: boolean
  convictionScore: number | null
  executionScore: number | null
  ruleComplianceLabel: string | null
  violatedRuleLabel: string | null
  violatedRuleLabels: string[]
  marketCondition: string | null
  exitEmotion: string | null
  dollarRisk: number | null
  points: number | null
  maxRrReached: number | null
  exitRr: number | null
  fullTakeProfit: boolean | null
  contracts: number | null
  chronology: DashboardTradeDateFields
  dimensions: Record<AnalyticsDimensionId, string | null>
}

function ratingBand(v: number | null | undefined): string | null {
  if (v == null || !Number.isFinite(v)) return null
  if (v <= 2) return "low (1-2)"
  if (v === 3) return "mid (3)"
  if (v >= 4) return "high (4-5)"
  return null
}

function stressBand(v: number | null | undefined): string | null {
  if (v == null || !Number.isFinite(v)) return null
  if (v <= 2) return "low stress"
  if (v === 3) return "mid stress"
  return "high stress"
}

function sleepQualityBand(v: number | null | undefined): string | null {
  return ratingBand(v)
}

function positionSizeBand(contracts: unknown): string | null {
  const c = Number(contracts)
  if (!Number.isFinite(c) || c <= 0) return null
  if (c <= 1) return "1 contract"
  if (c <= 3) return "2-3 contracts"
  return "4+ contracts"
}

function rrBand(rr: number | null, kind: "planned" | "realized"): string | null {
  if (rr == null || !Number.isFinite(rr)) return null
  if (rr < 1) return kind === "planned" ? "planned <1R" : "realized <1R"
  if (rr < 2) return kind === "planned" ? "planned 1-2R" : "realized 1-2R"
  if (rr < 3) return kind === "planned" ? "planned 2-3R" : "realized 2-3R"
  return kind === "planned" ? "planned 3R+" : "realized 3R+"
}

function moneyBand(value: number | null): string | null {
  if (value == null || !Number.isFinite(value)) return null
  if (value < 50) return "<$50 risk"
  if (value < 150) return "$50-149 risk"
  if (value < 300) return "$150-299 risk"
  return "$300+ risk"
}

function pointsBand(value: number | null): string | null {
  if (value == null || !Number.isFinite(value)) return null
  const abs = Math.abs(value)
  if (abs < 5) return "<5 pts"
  if (abs < 15) return "5-14 pts"
  if (abs < 30) return "15-29 pts"
  return "30+ pts"
}

function holdBand(minutes: number | null): string | null {
  if (minutes == null) return null
  if (minutes < 5) return "<5m"
  if (minutes < 30) return "5-30m"
  if (minutes < 120) return "30m-2h"
  if (minutes < 480) return "2h-8h"
  return "8h+"
}

function parseConfluenceTags(raw: unknown): string[] {
  if (raw == null) return []
  if (Array.isArray(raw)) {
    return raw.flatMap((item) => {
      const s = String(item ?? "").trim()
      return s ? [s] : []
    })
  }
  const text = String(raw).trim()
  if (!text) return []
  try {
    const parsed = JSON.parse(text) as unknown
    if (Array.isArray(parsed)) {
      return parsed.flatMap((item) => {
        const s = String(item ?? "").trim()
        return s ? [s] : []
      })
    }
  } catch {
    //
  }
  return text
    .split(/[,;|]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function parseHourEt(raw: unknown): number | null {
  if (raw == null || raw === "") return null
  const text = String(raw).trim()
  const date = new Date(text)
  if (!Number.isNaN(date.getTime())) return easternHour(date)
  const m = text.match(/^(\d{1,2}):(\d{2})/)
  if (!m) return null
  const h = parseInt(m[1], 10)
  return Number.isFinite(h) && h >= 0 && h <= 23 ? h : null
}

function followedPlanLabel(raw: unknown): string | null {
  if (raw === true || raw === "true" || raw === 1) return "followed plan"
  if (raw === false || raw === "false" || raw === 0) return "did not follow plan"
  return "plan not logged"
}

function accountModeFromRow(row: Record<string, unknown>): string | null {
  const mode = analyticsModeEffective({
    accountMode: row.mode as string | null,
    accountType: row.account_type as string | null,
    tradeMode: row.trade_mode as string | null,
  })
  return mode
}

export function prepareAnalyticsPopulation(
  bundle: TradingIntelligenceBundle
): AnalyticsTradeRecord[] {
  const psychologyTrades = bundle.rawTrades
    .map((row) => mapPsychologyReportTrade(row))
    .filter((row): row is NonNullable<typeof row> => row != null)

  const enriched = enrichPsychologyTrades(
    psychologyTrades,
    bundle.checkIns,
    null
  )

  const rawById = new Map(
    bundle.rawTrades.map((r) => [String(r.id ?? ""), r as Record<string, unknown>])
  )

  const ruleComplianceByTrade = bundle.rulesAnalytics?.checks
    ? perTradeRuleComplianceIndex(bundle.rulesAnalytics.checks)
    : new Map()

  const records: AnalyticsTradeRecord[] = []

  for (const item of enriched) {
    const raw = rawById.get(item.trade.id) ?? {}
    const pnl = knownPnl(raw.pnl ?? item.trade.pnl)
    const priced = pnl != null
    const win = priced ? pnl > 0 : null
    const durationSec = resolveTradeDurationSeconds({
      duration_seconds: raw.duration_seconds,
      entry_time: raw.entry_time as string | null,
      exit_time: raw.exit_time as string | null,
    })
    const holdMinutes =
      durationSec != null ? Math.round(durationSec / 60) : null
    const timeSource = resolveDashboardTradeTimeSource(
      raw as import("@/lib/dashboardTradeDate").DashboardTradeDateFields
    )
    const weekday = timeSource ? getTradingWeekday(timeSource) : null
    const tradingHourEt =
      parseHourEt(raw.entry_time) ?? (timeSource ? parseHourEt(timeSource) : null)

    const plannedRr =
      raw.rr != null && Number.isFinite(Number(raw.rr)) ? Number(raw.rr) : null
    const realizedRr: number | null =
      raw.realized_rr != null && Number.isFinite(Number(raw.realized_rr))
        ? Number(raw.realized_rr)
        : (item.trade.realizedRr ?? null)

    const tags = parseConfluenceTags(raw.top_confluences)
    const checkIn = item.dailyCheckIn
    const convictionScore =
      item.trade.confidence != null && Number.isFinite(item.trade.confidence)
        ? Number(item.trade.confidence)
        : raw.confidence != null && Number.isFinite(Number(raw.confidence))
          ? Number(raw.confidence)
          : null
    const executionScore =
      item.trade.executionRating != null &&
      Number.isFinite(item.trade.executionRating)
        ? Number(item.trade.executionRating)
        : raw.execution_rating != null &&
            Number.isFinite(Number(raw.execution_rating))
          ? Number(raw.execution_rating)
          : null
    const ruleRollup = ruleComplianceByTrade.get(item.trade.id)

    const base: Omit<AnalyticsTradeRecord, "dimensions" | "confluenceTags"> & {
      confluenceTags: string[]
    } = {
      tradeId: item.trade.id,
      priced,
      pnl,
      win,
      strategy: String(raw.strategy ?? "").trim() || null,
      session: String(raw.session ?? "").trim() || null,
      ticker: String(raw.ticker ?? "").trim().toUpperCase() || null,
      direction: String(raw.direction ?? "").trim() || null,
      weekday: weekday || null,
      tradingHourEt,
      holdMinutes,
      convictionBand: ratingBand(
        item.trade.confidence ?? (raw.confidence as number | null)
      ),
      executionBand: ratingBand(
        item.trade.executionRating ?? (raw.execution_rating as number | null)
      ),
      emotion: String(raw.emotion ?? item.trade.emotion ?? "").trim() || null,
      mistakeType:
        String(raw.mistake_type ?? item.trade.mistakeType ?? "").trim() || null,
      followedPlan: followedPlanLabel(raw.followed_plan ?? item.trade.followedPlan),
      sleepHoursBand: checkIn?.sleepHours != null
        ? resolveSleepBand(checkIn.sleepHours)
        : null,
      sleepQualityBand: sleepQualityBand(checkIn?.sleepQuality ?? null),
      stressBand: stressBand(checkIn?.stressLevel ?? null),
      confluenceTags: tags,
      accountMode: accountModeFromRow(raw),
      tradeMode: String(raw.trade_mode ?? raw.mode ?? "").trim() || null,
      positionSizeBand: positionSizeBand(raw.contracts),
      plannedRr,
      realizedRr,
      plannedRrBand: rrBand(plannedRr, "planned"),
      realizedRrBand: rrBand(realizedRr, "realized"),
      earlyExit:
        raw.early_exit === true || raw.early_exit === "true"
          ? true
          : raw.early_exit === false || raw.early_exit === "false"
            ? false
            : null,
      afterPriorLoss: item.previousTradeWasLoss,
      consecutiveLossesBefore: item.consecutiveLossesBefore,
      consecutiveWinsBefore: item.consecutiveWinsBefore,
      afterPriorWin: item.consecutiveWinsBefore > 0,
      convictionScore,
      executionScore,
      marketCondition: String(raw.market_condition ?? "").trim() || null,
      exitEmotion: String(raw.exit_emotion ?? "").trim() || null,
      dollarRisk:
        raw.dollar_risk != null && Number.isFinite(Number(raw.dollar_risk))
          ? Number(raw.dollar_risk)
          : null,
      points:
        raw.points != null && Number.isFinite(Number(raw.points))
          ? Number(raw.points)
          : null,
      maxRrReached:
        raw.max_rr_reached != null &&
        Number.isFinite(Number(raw.max_rr_reached))
          ? Number(raw.max_rr_reached)
          : null,
      exitRr:
        raw.exit_rr != null && Number.isFinite(Number(raw.exit_rr))
          ? Number(raw.exit_rr)
          : null,
      fullTakeProfit:
        raw.full_tp === true || raw.full_tp === "true"
          ? true
          : raw.full_tp === false || raw.full_tp === "false"
            ? false
            : null,
      contracts: (() => {
        const c = Number(raw.contracts)
        return Number.isFinite(c) && c > 0 ? c : null
      })(),
      chronology: {
        entry_time: raw.entry_time as string | null,
        exit_time: raw.exit_time as string | null,
        trade_date: raw.trade_date as string | null,
        date: raw.date as string | null,
        created_at: raw.created_at as string | null,
      },
      ruleComplianceLabel: ruleRollup
        ? ruleRollup.complianceLabel === "compliant"
          ? "rules compliant"
          : ruleRollup.complianceLabel === "violation"
            ? "rule violation"
            : "rules unevaluated"
        : "rules unevaluated",
      violatedRuleLabel: ruleRollup?.primaryViolatedRule ?? null,
      violatedRuleLabels: ruleRollup?.violatedRuleLabels ?? [],
    }

    const dimensions: Record<AnalyticsDimensionId, string | null> = {
      strategy: base.strategy,
      session: base.session,
      ticker: base.ticker,
      direction: base.direction,
      weekday: base.weekday,
      trading_hour_et:
        base.tradingHourEt != null ? `${base.tradingHourEt}:00 ET` : null,
      hold_duration_band: holdBand(base.holdMinutes),
      conviction_band: base.convictionBand,
      execution_band: base.executionBand,
      conviction_score:
        convictionScore != null ? String(convictionScore) : null,
      execution_score:
        executionScore != null ? String(executionScore) : null,
      emotion: base.emotion,
      mistake_type: base.mistakeType,
      followed_plan: base.followedPlan,
      sleep_hours_band: base.sleepHoursBand,
      sleep_quality_band: base.sleepQualityBand,
      stress_band: base.stressBand,
      confluence_tag: null,
      account_mode: base.accountMode,
      trade_mode: base.tradeMode,
      position_size_band: base.positionSizeBand,
      planned_rr_band: base.plannedRrBand,
      realized_rr_band: base.realizedRrBand,
      early_exit:
        base.earlyExit == null
          ? null
          : base.earlyExit
            ? "early exit"
            : "not early exit",
      after_prior_loss: base.afterPriorLoss ? "after prior loss" : "not after prior loss",
      after_prior_win: base.afterPriorWin ? "after prior win" : "not after prior win",
      consecutive_wins_before:
        base.consecutiveWinsBefore <= 0
          ? "0 prior wins"
          : base.consecutiveWinsBefore === 1
            ? "1 prior win"
            : base.consecutiveWinsBefore === 2
              ? "2 prior wins"
              : "3+ prior wins",
      consecutive_losses_before:
        base.consecutiveLossesBefore <= 0
          ? "0 prior losses"
          : base.consecutiveLossesBefore === 1
            ? "1 prior loss"
            : base.consecutiveLossesBefore === 2
              ? "2 prior losses"
              : "3+ prior losses",
      rule_compliance: base.ruleComplianceLabel,
      violated_rule:
        base.violatedRuleLabels.length === 0
          ? null
          : base.violatedRuleLabels.length === 1
            ? base.violatedRuleLabels[0]
            : "multiple violations",
      market_condition: base.marketCondition,
      exit_emotion: base.exitEmotion,
      dollar_risk_band: moneyBand(base.dollarRisk),
      points_band: pointsBand(base.points),
      max_rr_reached_band: rrBand(base.maxRrReached, "realized"),
      exit_rr_band: rrBand(base.exitRr, "realized"),
      full_take_profit:
        base.fullTakeProfit == null
          ? null
          : base.fullTakeProfit
            ? "full take profit"
            : "not full take profit",
      morning_rating_band: ratingBand(checkIn?.morningRating ?? null),
      energy_band: ratingBand(checkIn?.energyLevel ?? null),
      focus_band: ratingBand(checkIn?.focusLevel ?? null),
    }

    records.push({
      ...base,
      confluenceTags: tags,
      dimensions: {
        ...dimensions,
        confluence_tag:
          tags.length === 0
            ? null
            : tags.length === 1
              ? tags[0]
              : tags.join(" + "),
      },
    })
  }

  return records
}