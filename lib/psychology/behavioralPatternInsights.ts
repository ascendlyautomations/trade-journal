import { enrichPsychologyTrades } from "./reports/enrich.ts"
import { psychologyTradeMetrics, resolvePsychologyReliability } from "./reports/metrics.ts"
import {
  formatPsychologyMoney,
  formatPsychologyWinRate,
} from "./reports/format.ts"
import type {
  PsychologyInsightCard,
  PsychologyReportTrade,
} from "./reports/types.ts"
import type { TraderDailyCheckIn } from "../dailyCheckIn/types.ts"
import { PSYCHOLOGY_ADVANCED_MIN_TRADES } from "./reports/comparisons.ts"

const MIN_SIDE = PSYCHOLOGY_ADVANCED_MIN_TRADES
const MIN_MISTAKE_TRADES = 3

function insightCard(
  id: string,
  sectionTitle: string,
  headline: string,
  detail: string,
  sampleSize: number,
  rankingScore: number
): PsychologyInsightCard {
  return {
    id,
    category: "mentalState",
    sectionTitle,
    headline,
    detail,
    sampleSize,
    reliability: resolvePsychologyReliability(sampleSize),
    rankingScore,
  }
}

function splitConviction(trades: readonly PsychologyReportTrade[]) {
  const low = trades.filter(
    (t) => t.confidence != null && t.confidence <= 2
  )
  const high = trades.filter(
    (t) => t.confidence != null && t.confidence >= 4
  )
  return { low, high }
}

function splitExecution(trades: readonly PsychologyReportTrade[]) {
  const low = trades.filter(
    (t) => t.executionRating != null && t.executionRating <= 2
  )
  const high = trades.filter(
    (t) => t.executionRating != null && t.executionRating >= 4
  )
  return { low, high }
}

function comparisonDetail(
  leftLabel: string,
  left: ReturnType<typeof psychologyTradeMetrics>,
  rightLabel: string,
  right: ReturnType<typeof psychologyTradeMetrics>
): string {
  const leftPnL = left.averagePnL != null ? formatPsychologyMoney(left.averagePnL) : "n/a"
  const rightPnL = right.averagePnL != null ? formatPsychologyMoney(right.averagePnL) : "n/a"
  const leftWr = formatPsychologyWinRate(left.winRate)
  const rightWr = formatPsychologyWinRate(right.winRate)
  return `${leftLabel}: ${leftPnL} avg · ${leftWr} WR (${left.tradeCount} trades) vs ${rightLabel}: ${rightPnL} avg · ${rightWr} WR (${right.tradeCount} trades)`
}

export function buildBehavioralPatternInsights(
  trades: readonly PsychologyReportTrade[],
  checkIns: readonly TraderDailyCheckIn[] = []
): PsychologyInsightCard[] {
  const cards: PsychologyInsightCard[] = []
  const enriched = enrichPsychologyTrades(trades, checkIns, null)

  const { low: lowConv, high: highConv } = splitConviction(trades)
  if (
    lowConv.length >= MIN_SIDE &&
    highConv.length >= MIN_SIDE
  ) {
    const lowM = psychologyTradeMetrics(lowConv)
    const highM = psychologyTradeMetrics(highConv)
    cards.push(
      insightCard(
        "behavioral.conviction",
        "Conviction vs. performance",
        highM.averagePnL != null && lowM.averagePnL != null && highM.averagePnL > lowM.averagePnL
          ? "Higher conviction entries performed better"
          : "Conviction bands compared",
        comparisonDetail("Low (1–2)", lowM, "High (4–5)", highM),
        highConv.length + lowConv.length,
        0.55
      )
    )
  }

  const { low: lowExec, high: highExec } = splitExecution(trades)
  if (lowExec.length >= MIN_SIDE && highExec.length >= MIN_SIDE) {
    const lowM = psychologyTradeMetrics(lowExec)
    const highM = psychologyTradeMetrics(highExec)
    cards.push(
      insightCard(
        "behavioral.execution",
        "Execution rating vs. performance",
        highM.averagePnL != null && lowM.averagePnL != null && highM.averagePnL > lowM.averagePnL
          ? "Higher execution ratings aligned with better results"
          : "Execution bands compared",
        comparisonDetail("Low (1–2)", lowM, "High (4–5)", highM),
        highExec.length + lowExec.length,
        0.52
      )
    )
  }

  const byEmotion = new Map<string, PsychologyReportTrade[]>()
  for (const trade of trades) {
    const tag = String(trade.emotion ?? "").trim()
    if (!tag) continue
    const bucket = byEmotion.get(tag) ?? []
    bucket.push(trade)
    byEmotion.set(tag, bucket)
  }
  const emotionBuckets = [...byEmotion.entries()].filter(
    ([, bucket]) => bucket.length >= MIN_SIDE
  )
  if (emotionBuckets.length >= 2) {
    const metrics = emotionBuckets.map(([emotion, bucket]) => ({
      emotion,
      metrics: psychologyTradeMetrics(bucket),
    }))
    metrics.sort(
      (a, b) => (b.metrics.averagePnL ?? 0) - (a.metrics.averagePnL ?? 0)
    )
    const best = metrics[0]
    const worst = metrics[metrics.length - 1]
    if (best && worst && best.emotion !== worst.emotion) {
      cards.push(
        insightCard(
          "behavioral.emotion",
          "Emotional state vs. performance",
          `“${best.emotion}” vs “${worst.emotion}”`,
          comparisonDetail(
            best.emotion,
            best.metrics,
            worst.emotion,
            worst.metrics
          ),
          best.metrics.tradeCount + worst.metrics.tradeCount,
          0.48
        )
      )
    }
  }

  const mistakeBuckets = new Map<string, PsychologyReportTrade[]>()
  for (const trade of trades) {
    const tag = String(trade.mistakeType ?? "").trim()
    if (!tag) continue
    const bucket = mistakeBuckets.get(tag) ?? []
    bucket.push(trade)
    mistakeBuckets.set(tag, bucket)
  }
  let worstMistake: {
    label: string
    totalLoss: number
    count: number
  } | null = null
  for (const [label, bucket] of mistakeBuckets) {
    if (bucket.length < MIN_MISTAKE_TRADES) continue
    const loss = bucket
      .flatMap((t) => (t.pnl != null && t.pnl < 0 ? [t.pnl] : []))
      .reduce((s, p) => s + p, 0)
    if (loss < 0 && (!worstMistake || loss < worstMistake.totalLoss)) {
      worstMistake = { label, totalLoss: loss, count: bucket.length }
    }
  }
  if (worstMistake) {
    cards.push(
      insightCard(
        "behavioral.mistakes",
        "Recurring mistakes",
        `“${worstMistake.label}” cost the most`,
        `${formatPsychologyMoney(worstMistake.totalLoss)} combined loss · ${worstMistake.count} tagged trades`,
        worstMistake.count,
        0.45
      )
    )
  }

  const afterLosses = enriched.filter((r) => r.consecutiveLossesBefore >= 2).map((r) => r.trade)
  const afterWins = enriched.filter((r) => r.consecutiveWinsBefore >= 2).map((r) => r.trade)
  const neutral = enriched
    .filter((r) => r.consecutiveLossesBefore === 0 && r.consecutiveWinsBefore < 2)
    .map((r) => r.trade)

  if (afterLosses.length >= MIN_SIDE && neutral.length >= MIN_SIDE) {
    const lossM = psychologyTradeMetrics(afterLosses)
    const baseM = psychologyTradeMetrics(neutral)
    cards.push(
      insightCard(
        "behavioral.afterLossStreak",
        "After losing streaks",
        "Trading after 2+ consecutive losses",
        comparisonDetail("After 2+ losses", lossM, "Neutral entry", baseM),
        afterLosses.length + neutral.length,
        0.42
      )
    )
  }

  if (afterWins.length >= MIN_SIDE && neutral.length >= MIN_SIDE) {
    const winM = psychologyTradeMetrics(afterWins)
    const baseM = psychologyTradeMetrics(neutral)
    cards.push(
      insightCard(
        "behavioral.afterWinStreak",
        "After winning streaks",
        "Trading after 2+ consecutive wins",
        comparisonDetail("After 2+ wins", winM, "Neutral entry", baseM),
        afterWins.length + neutral.length,
        0.4
      )
    )
  }

  cards.sort((a, b) => b.rankingScore - a.rankingScore)
  return cards
}

export function behavioralPatternInsightsForCoach(
  cards: readonly PsychologyInsightCard[]
): Array<{
  id: string
  category: string
  headline: string
  detail: string
  sampleSize: number
  reliability: string
}> {
  return cards.map((card) => ({
    id: card.id,
    category: card.category,
    headline: card.headline,
    detail: card.detail,
    sampleSize: card.sampleSize,
    reliability: card.reliability,
  }))
}