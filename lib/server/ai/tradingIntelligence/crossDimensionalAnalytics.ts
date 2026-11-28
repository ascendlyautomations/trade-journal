import { knownPnl } from "@/lib/analytics/knownPnl"
import { averageRrFromTrades } from "@/lib/tradeRr"
import type { MatchedTradingDay } from "@/lib/psychology/matchedTradingDays"
import {
  psychologyTradeMetrics,
  resolvePsychologyReliability,
} from "@/lib/psychology/reports/metrics"
import type { PsychologyReportTrade } from "@/lib/psychology/reports/types"
import { enrichPsychologyTrades } from "@/lib/psychology/reports/enrich"
import type { PsychologyEnrichedTrade } from "@/lib/psychology/reports/types"
import { psychologyTradeDateKey } from "@/lib/psychology/tradeDateKey"
import type { TraderDailyCheckIn } from "@/lib/dailyCheckIn/types"
import type { PreferenceRuleContext } from "@/lib/analytics/preferenceCompliance"

const MIN_SIDE = 3

type RatingBand = "low" | "mid" | "high"

function ratingBand(v: number | null | undefined): RatingBand | null {
  if (v == null || !Number.isFinite(v)) return null
  if (v <= 2) return "low"
  if (v === 3) return "mid"
  if (v >= 4) return "high"
  return null
}

function isFridayTradingDayKey(dateKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false
  const d = new Date(`${dateKey}T12:00:00-05:00`)
  return d.getDay() === 5
}

function avgExecution(
  rows: readonly PsychologyEnrichedTrade[]
): number | null {
  const vals = rows.flatMap((r) => {
    const er = r.trade.executionRating
    return er != null ? [er] : []
  })
  return avg(vals)
}

function planAdherenceRate(
  rows: readonly PsychologyEnrichedTrade[]
): number | null {
  const tagged = rows.filter((r) => r.trade.followedPlan != null)
  if (tagged.length === 0) return null
  const followed = tagged.filter((r) => r.trade.followedPlan === true).length
  return followed / tagged.length
}

function avgRealizedRr(
  rows: readonly PsychologyEnrichedTrade[]
): number | null {
  const vals = rows.flatMap((r) => {
    const rr = r.trade.realizedRr
    return rr != null && Number.isFinite(rr) ? [rr] : []
  })
  return avg(vals)
}

function avgContractsForRows(
  rows: readonly PsychologyEnrichedTrade[],
  contractsByTradeId: Map<string, number>
): number | null {
  const vals = rows.flatMap((r) => {
    const c = contractsByTradeId.get(r.trade.id)
    return c != null && Number.isFinite(c) ? [c] : []
  })
  return avg(vals)
}

function avgTradesPerDayAfter(
  rows: readonly PsychologyEnrichedTrade[]
): number | null {
  const vals = rows.map((r) => r.tradeNumberInDay)
  return avg(vals)
}

function matchedCrossDimensionalBlock(
  enriched: PsychologyEnrichedTrade[],
  contractsByTradeId: Map<string, number>
): string[] {
  const matched = enriched.filter((e) => e.dailyCheckIn != null)
  if (matched.length < MIN_SIDE) return []

  const out: string[] = [
    "MATCHED RECORD CROSS-DIMENSIONAL (each trade paired with same-day check-in; correlation only):",
  ]

  const sleepHigh = matched.filter(
    (e) => ratingBand(e.dailyCheckIn?.sleepQuality) === "high"
  )
  const sleepLow = matched.filter(
    (e) => ratingBand(e.dailyCheckIn?.sleepQuality) === "low"
  )
  if (sleepHigh.length >= MIN_SIDE && sleepLow.length >= MIN_SIDE) {
    const highExec = avgExecution(sleepHigh)
    const lowExec = avgExecution(sleepLow)
    out.push(
      `Sleep quality (matched days) vs execution rating: high sleep n=${sleepHigh.length} avg execution ${highExec?.toFixed(2) ?? "n/a"}; low sleep n=${sleepLow.length} avg execution ${lowExec?.toFixed(2) ?? "n/a"}.`
    )
  }

  const stressHigh = matched.filter(
    (e) => ratingBand(e.dailyCheckIn?.stressLevel) === "high"
  )
  const stressLow = matched.filter(
    (e) => ratingBand(e.dailyCheckIn?.stressLevel) === "low"
  )
  if (stressHigh.length >= MIN_SIDE && stressLow.length >= MIN_SIDE) {
    const highPlan = planAdherenceRate(stressHigh)
    const lowPlan = planAdherenceRate(stressLow)
    out.push(
      `Stress (matched days) vs plan adherence: high stress n=${stressHigh.length} followed-plan rate ${fmtPct(highPlan)}; low stress n=${stressLow.length} rate ${fmtPct(lowPlan)}.`
    )
  }

  const fridayMatched = matched.filter((e) =>
    isFridayTradingDayKey(psychologyTradeDateKey(e.trade))
  )
  const weekdayMatched = matched.filter(
    (e) => !isFridayTradingDayKey(psychologyTradeDateKey(e.trade))
  )
  if (fridayMatched.length >= MIN_SIDE && weekdayMatched.length >= MIN_SIDE) {
    const friStress = avg(
      fridayMatched.flatMap((e) =>
        e.dailyCheckIn?.stressLevel != null ? [e.dailyCheckIn.stressLevel] : []
      )
    )
    const wkStress = avg(
      weekdayMatched.flatMap((e) =>
        e.dailyCheckIn?.stressLevel != null ? [e.dailyCheckIn.stressLevel] : []
      )
    )
    const friM = psychologyTradeMetrics(fridayMatched.map((e) => e.trade))
    const wkM = psychologyTradeMetrics(weekdayMatched.map((e) => e.trade))
    out.push(
      `Friday trading days vs other days (matched check-ins): Friday n=${fridayMatched.length} avg stress ${friStress?.toFixed(2) ?? "n/a"}, win rate ${fmtPct(friM.winRate)}, avg P&L ${fmtMoney(friM.averagePnL)}; other n=${weekdayMatched.length} avg stress ${wkStress?.toFixed(2) ?? "n/a"}, win rate ${fmtPct(wkM.winRate)}, avg P&L ${fmtMoney(wkM.averagePnL)}.`
    )
  }

  const afterLoss = enriched.filter((e) => e.previousTradeWasLoss)
  const notAfter = enriched.filter((e) => !e.previousTradeWasLoss)
  if (afterLoss.length >= MIN_SIDE && notAfter.length >= MIN_SIDE) {
    const afterContracts = avgContractsForRows(afterLoss, contractsByTradeId)
    const baseContracts = avgContractsForRows(notAfter, contractsByTradeId)
    const afterFreq = avgTradesPerDayAfter(afterLoss)
    const baseFreq = avgTradesPerDayAfter(notAfter)
    out.push(
      `After a loss vs otherwise: after-loss n=${afterLoss.length} avg contracts ${afterContracts?.toFixed(2) ?? "n/a"}, avg trade # in day ${afterFreq?.toFixed(2) ?? "n/a"}; baseline n=${notAfter.length} avg contracts ${baseContracts?.toFixed(2) ?? "n/a"}, trade # in day ${baseFreq?.toFixed(2) ?? "n/a"}.`
    )
  }

  const followed = enriched.filter((e) => e.trade.followedPlan === true)
  const broke = enriched.filter((e) => e.trade.followedPlan === false)
  if (followed.length >= MIN_SIDE && broke.length >= MIN_SIDE) {
    const fRr = avgRealizedRr(followed)
    const bRr = avgRealizedRr(broke)
    out.push(
      `Plan adherence vs realized R:R: followed plan n=${followed.length} avg realized R:R ${fRr?.toFixed(2) ?? "n/a"}; did not follow n=${broke.length} avg realized R:R ${bRr?.toFixed(2) ?? "n/a"}.`
    )
  }

  return out.length > 1 ? out : []
}

function fmtMoney(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return "n/a"
  return `$${n.toFixed(2)}`
}

function fmtPct(rate: number | null): string {
  if (rate == null || !Number.isFinite(rate)) return "n/a"
  return `${(rate * 100).toFixed(1)}%`
}

function sideLine(
  label: string,
  trades: readonly PsychologyReportTrade[]
): string {
  const m = psychologyTradeMetrics(trades)
  const rel = resolvePsychologyReliability(m.tradeCount)
  return (
    `${label}: n=${m.tradeCount}, priced=${m.winCount + m.lossCount}, ` +
    `win rate ${fmtPct(m.winRate)}, avg P&L ${fmtMoney(m.averagePnL)}, ` +
    `expectancy ${fmtMoney(m.expectancy)}, reliability=${rel}`
  )
}

function comparePair(
  title: string,
  leftLabel: string,
  left: readonly PsychologyReportTrade[],
  rightLabel: string,
  right: readonly PsychologyReportTrade[]
): string | null {
  if (left.length < MIN_SIDE && right.length < MIN_SIDE) return null
  return [
    `${title} (association only, not causation):`,
    sideLine(leftLabel, left),
    sideLine(rightLabel, right),
  ].join("\n")
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null
  return nums.reduce((s, n) => s + n, 0) / nums.length
}

function dayCheckInCompare(
  title: string,
  days: MatchedTradingDay[],
  read: (d: MatchedTradingDay) => number | null
): string | null {
  const winners = days.filter((d) => d.dailyPnL > 0)
  const losers = days.filter((d) => d.dailyPnL < 0)
  if (winners.length < MIN_SIDE || losers.length < MIN_SIDE) return null
  const wVals = winners.flatMap((d) => {
    const v = read(d)
    return v != null ? [v] : []
  })
  const lVals = losers.flatMap((d) => {
    const v = read(d)
    return v != null ? [v] : []
  })
  if (wVals.length < MIN_SIDE || lVals.length < MIN_SIDE) return null
  return (
    `${title} on profitable vs unprofitable trading days (matched check-in days, n=${days.length} days): ` +
    `profitable days avg ${avg(wVals)?.toFixed(2)} (${winners.length}d) vs ` +
    `unprofitable days avg ${avg(lVals)?.toFixed(2)} (${losers.length}d). Correlation only.`
  )
}

export function buildCrossDimensionalAnalyticsText(input: {
  psychologyTrades: readonly PsychologyReportTrade[]
  rawRows: readonly Record<string, unknown>[]
  matchedDays: MatchedTradingDay[]
  checkIns: readonly TraderDailyCheckIn[]
  preferences: PreferenceRuleContext | null
}): string {
  const lines: string[] = [
    "CROSS-DIMENSIONAL ANALYTICS (full eligible population, correlation not causation):",
  ]

  const pricedWins = input.psychologyTrades.filter(
    (t) => t.pnl != null && t.pnl > 0
  )
  const pricedLosses = input.psychologyTrades.filter(
    (t) => t.pnl != null && t.pnl < 0
  )
  const winLoss = comparePair(
    "Winning vs losing trades (priced)",
    "Winners",
    pricedWins,
    "Losers",
    pricedLosses
  )
  if (winLoss) lines.push(winLoss)

  const highConf = input.psychologyTrades.filter(
    (t) => t.confidence != null && t.confidence >= 4
  )
  const lowConf = input.psychologyTrades.filter(
    (t) => t.confidence != null && t.confidence >= 1 && t.confidence <= 2
  )
  const conf = comparePair(
    "Conviction (confidence 4–5 vs 1–2)",
    "High conviction",
    highConf,
    "Low conviction",
    lowConf
  )
  if (conf) lines.push(conf)

  const highExec = input.psychologyTrades.filter(
    (t) => t.executionRating != null && t.executionRating >= 4
  )
  const lowExec = input.psychologyTrades.filter(
    (t) => t.executionRating != null && t.executionRating >= 1 && t.executionRating <= 2
  )
  const exec = comparePair(
    "Execution rating (4–5 vs 1–2)",
    "Strong execution",
    highExec,
    "Weak execution",
    lowExec
  )
  if (exec) lines.push(exec)

  const followed = input.psychologyTrades.filter((t) => t.followedPlan === true)
  const broke = input.psychologyTrades.filter((t) => t.followedPlan === false)
  const plan = comparePair(
    "Plan adherence",
    "Followed plan",
    followed,
    "Did not follow plan",
    broke
  )
  if (plan) lines.push(plan)

  const enrichedAll = enrichPsychologyTrades(
    input.psychologyTrades,
    input.checkIns,
    input.preferences
  )
  const afterLoss = enrichedAll
    .filter((e) => e.previousTradeWasLoss)
    .map((e) => e.trade)
  const notAfterLoss = enrichedAll
    .filter((e) => !e.previousTradeWasLoss)
    .map((e) => e.trade)
  const revenge = comparePair(
    "Trades immediately after a loss vs not",
    "After prior loss",
    afterLoss,
    "Not after prior loss",
    notAfterLoss
  )
  if (revenge) lines.push(revenge)

  const mistakeMap = new Map<string, PsychologyReportTrade[]>()
  for (const t of input.psychologyTrades) {
    const key = (t.mistakeType ?? "").trim() || "(no mistake logged)"
    const bucket = mistakeMap.get(key) ?? []
    bucket.push(t)
    mistakeMap.set(key, bucket)
  }
  const mistakeLines = [...mistakeMap.entries()]
    .filter(([, trades]) => trades.length >= MIN_SIDE)
    .sort(
      (a, b) =>
        (b[1].reduce((s, t) => s + (t.pnl ?? 0), 0) ?? 0) -
        (a[1].reduce((s, t) => s + (t.pnl ?? 0), 0) ?? 0)
    )
    .slice(0, 6)
    .map(([k, trades]) => {
      const m = psychologyTradeMetrics(trades)
      return `  - ${k}: n=${m.tradeCount}, net P&L ${fmtMoney(m.totalPnL)}, win rate ${fmtPct(m.winRate)}`
    })
  if (mistakeLines.length) {
    lines.push(`Mistake types (full scope):\n${mistakeLines.join("\n")}`)
  }

  const largeIds = new Set(
    input.rawRows
      .filter((r) => Number(r.contracts) >= 4)
      .map((r) => String(r.id ?? ""))
  )
  const smallIds = new Set(
    input.rawRows
      .filter((r) => {
        const c = Number(r.contracts)
        return Number.isFinite(c) && c > 0 && c <= 1
      })
      .map((r) => String(r.id ?? ""))
  )
  if (largeIds.size >= MIN_SIDE && smallIds.size >= MIN_SIDE) {
    const largeMapped = input.psychologyTrades.filter((t) => largeIds.has(t.id))
    const smallMapped = input.psychologyTrades.filter((t) => smallIds.has(t.id))
    const sizing = comparePair(
      "Position sizing (larger vs smaller contracts)",
      "4+ contracts",
      largeMapped,
      "1 contract",
      smallMapped
    )
    if (sizing) lines.push(sizing)
  }

  const rrPlanned = input.psychologyTrades.filter(
    (t) => t.rr != null && t.rr >= 2
  )
  const rrTight = input.psychologyTrades.filter(
    (t) => t.rr != null && t.rr > 0 && t.rr < 1.5
  )
  const rrCmp = comparePair(
    "Planned R:R (2+ vs under 1.5)",
    "Higher planned RR",
    rrPlanned,
    "Tighter planned RR",
    rrTight
  )
  if (rrCmp) lines.push(rrCmp)

  const checkDims: Array<{
    title: string
    read: (d: MatchedTradingDay) => number | null
  }> = [
    { title: "Sleep hours", read: (d) => d.checkIn.sleepHours },
    { title: "Sleep quality", read: (d) => d.checkIn.sleepQuality },
    { title: "Morning rating", read: (d) => d.checkIn.morningRating },
    { title: "Stress", read: (d) => d.checkIn.stressLevel },
    { title: "Energy", read: (d) => d.checkIn.energyLevel },
    { title: "Focus", read: (d) => d.checkIn.focusLevel },
  ]
  for (const dim of checkDims) {
    const line = dayCheckInCompare(dim.title, input.matchedDays, dim.read)
    if (line) lines.push(line)
  }

  const fri = input.psychologyTrades.filter((t) =>
    isFridayTradingDayKey(psychologyTradeDateKey(t))
  )
  const notFri = input.psychologyTrades.filter(
    (t) => !isFridayTradingDayKey(psychologyTradeDateKey(t))
  )
  const friLine = comparePair(
    "Friday vs other weekdays",
    "Friday",
    fri,
    "Mon–Thu (+ weekends if present)",
    notFri
  )
  if (friLine) lines.push(friLine)

  const sessionMap = new Map<string, Record<string, unknown>[]>()
  for (const r of input.rawRows) {
    const key = String(r.session ?? "").trim() || "(not logged)"
    const bucket = sessionMap.get(key) ?? []
    bucket.push(r)
    sessionMap.set(key, bucket)
  }
  const sessionLines = [...sessionMap.entries()]
    .filter(([, rows]) => rows.length >= MIN_SIDE)
    .map(([k, rows]) => {
      const pnls = rows.flatMap((t) => {
        const p = knownPnl(t.pnl)
        return p == null ? [] : [p]
      })
      const net = pnls.reduce((s, p) => s + p, 0)
      const wins = pnls.filter((p) => p > 0).length
      const wr = pnls.length ? wins / pnls.length : null
      const avgRr = averageRrFromTrades(rows)
      return `  - ${k}: n=${rows.length}, net ${fmtMoney(net)}, win rate ${fmtPct(wr)}, avg RR ${avgRr?.toFixed(2) ?? "n/a"}`
    })
  if (sessionLines.length) {
    lines.push(`Sessions (full scope):\n${sessionLines.join("\n")}`)
  }

  const contractsByTradeId = new Map<string, number>()
  for (const r of input.rawRows) {
    const id = String(r.id ?? "")
    const c = Number(r.contracts)
    if (id && Number.isFinite(c)) contractsByTradeId.set(id, c)
  }
  const matchedBlock = matchedCrossDimensionalBlock(enrichedAll, contractsByTradeId)
  for (const block of matchedBlock) {
    lines.push(block)
  }

  if (lines.length === 1) {
    lines.push(
      "Insufficient tagged data for cross-dimensional splits in this scope (need more priced trades, check-ins on trading days, or journal tags)."
    )
  }

  return lines.join("\n\n")
}