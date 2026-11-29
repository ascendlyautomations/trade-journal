/**
 * Dashboard-equivalent trade analytics for AI coaches (full scoped population).
 * Shared with Dashboard logic; safe for server bundles (no React).
 */

import {
  COMPARATIVE_MIN_PER_SIDE,
  knownPnl,
  qualifiedExtreme,
} from "@/lib/analytics/knownPnl"
import {
  computeLongShortPerformance,
  type LongShortPerformance,
} from "@/lib/dashboardLongShortStats"
import {
  computeHoldTimeStats,
  type HoldTimeStats,
} from "@/lib/dashboardHoldTimeStats"
import {
  computeDashboardRrTargetAnalysis,
  type DashboardRrTargetAnalysis,
} from "@/lib/dashboardRrTargetAnalysis"
import { getTradingWeekday } from "@/lib/formatDate"
import {
  resolveDashboardTradeTimeSource,
  type DashboardTradeDateFields,
} from "@/lib/dashboardTradeDate"
import { easternHour } from "@/lib/analytics/knownPnl"
import { averageRealizedRrFromTrades } from "@/lib/tradePointsAndRealizedRr"
import { averageRrFromTrades } from "@/lib/tradeRr"

export type CoachTradeRow = DashboardTradeDateFields &
  Record<string, unknown> & {
    ticker?: unknown
    strategy?: unknown
    session?: unknown
    direction?: unknown
    pnl?: unknown
    rr?: unknown
    realized_rr?: unknown
    max_rr_reached?: unknown
    top_confluences?: unknown
    duration_seconds?: unknown
    entry_time?: unknown
    exit_time?: unknown
  }

export type CoachPerformanceGroupRow = {
  key: string
  label: string
  trades: number
  pricedTrades: number
  wins: number
  winRate: number | null
  totalPnL: number
  avgPnL: number | null
  avgPlannedRr: number | null
  avgRealizedRr: number | null
}

export type CoachCombinedSetupRow = CoachPerformanceGroupRow & {
  comboKey: string
}

export type CoachTradingHoursSummary = {
  hourlyNetPnl: Array<{ hour: number; trades: number; netPnL: number; avgPnL: number | null }>
  bestHour: number | null
  worstHour: number | null
  hasValidData: boolean
}

export type DashboardCoachAnalytics = {
  strategyRows: CoachPerformanceGroupRow[]
  symbolRows: CoachPerformanceGroupRow[]
  sessionRows: CoachPerformanceGroupRow[]
  weekdayRows: CoachPerformanceGroupRow[]
  directionRows: CoachPerformanceGroupRow[]
  confluenceRows: CoachPerformanceGroupRow[]
  combinedSetups: CoachCombinedSetupRow[]
  combinedBest: CoachCombinedSetupRow | null
  combinedWorst: CoachCombinedSetupRow | null
  tradingHours: CoachTradingHoursSummary | null
  holdTime: HoldTimeStats
  longShort: LongShortPerformance
  rrTarget: DashboardRrTargetAnalysis
}

function aggregateByKey(
  trades: CoachTradeRow[],
  keyFn: (t: CoachTradeRow) => string | null,
  labelFn: (key: string) => string
): CoachPerformanceGroupRow[] {
  const buckets = new Map<
    string,
    { trades: CoachTradeRow[]; priced: number; wins: number; net: number }
  >()

  for (const t of trades) {
    const key = keyFn(t)
    if (key == null || !key.trim()) continue
    const normalized = key.trim()
    if (normalized === "—" || normalized === "(not logged)") continue
    const bucket = buckets.get(normalized) ?? {
      trades: [],
      priced: 0,
      wins: 0,
      net: 0,
    }
    bucket.trades.push(t)
    const pnl = knownPnl(t.pnl)
    if (pnl != null) {
      bucket.priced += 1
      bucket.net += pnl
      if (pnl > 0) bucket.wins += 1
    }
    buckets.set(normalized, bucket)
  }

  return [...buckets.entries()]
    .map(([key, b]) => {
      const winRate = b.priced > 0 ? b.wins / b.priced : null
      const avgPnL = b.priced > 0 ? b.net / b.priced : null
      return {
        key,
        label: labelFn(key),
        trades: b.trades.length,
        pricedTrades: b.priced,
        wins: b.wins,
        winRate,
        totalPnL: b.net,
        avgPnL,
        avgPlannedRr: averageRrFromTrades(b.trades),
        avgRealizedRr: averageRealizedRrFromTrades(b.trades),
      }
    })
    .sort((a, b) => b.totalPnL - a.totalPnL)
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
    // comma-separated fallback
  }
  return text
    .split(/[,;|]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function formatComboKey(key: string): string {
  const parts = key.split("|").map((p) => {
    const idx = p.indexOf(":")
    return idx >= 0 ? p.slice(idx + 1) : p
  })
  if (parts.length === 2) return `${parts[1]} during ${parts[0]}`
  if (parts.length === 3) return `${parts[1]} during ${parts[0]} going ${parts[2]}`
  return parts.filter(Boolean).join(" · ")
}

function analyzeCombinedSetups(trades: CoachTradeRow[]): CoachCombinedSetupRow[] {
  const stats: Record<
    string,
    { key: string; trades: number; wins: number; net: number; rows: CoachTradeRow[] }
  > = {}

  for (const trade of trades) {
    const pnl = knownPnl(trade.pnl)
    if (pnl == null) continue
    const s = String(trade.session ?? "—")
    const t = String(trade.ticker ?? "—")
    const d = String(trade.direction ?? "—")
    const combos = [
      `session:${s}|ticker:${t}`,
      `session:${s}|direction:${d}`,
      `ticker:${t}|direction:${d}`,
      `session:${s}|ticker:${t}|direction:${d}`,
    ]
    for (const key of combos) {
      if (key.includes("undefined") || key.includes("—|") || key.endsWith(":—")) continue
      const row = stats[key] ?? { key, trades: 0, wins: 0, net: 0, rows: [] }
      row.trades += 1
      row.net += pnl
      if (pnl > 0) row.wins += 1
      row.rows.push(trade)
      stats[key] = row
    }
  }

  return Object.values(stats)
    .filter((row) => row.trades >= COMPARATIVE_MIN_PER_SIDE)
    .map((row) => {
      const priced = row.rows.filter((t) => knownPnl(t.pnl) != null).length
      const winRate = priced > 0 ? row.wins / priced : null
      const label = formatComboKey(row.key)
      return {
        comboKey: row.key,
        key: row.key,
        label,
        trades: row.trades,
        pricedTrades: priced,
        wins: row.wins,
        winRate,
        totalPnL: row.net,
        avgPnL: priced > 0 ? row.net / priced : null,
        avgPlannedRr: averageRrFromTrades(row.rows),
        avgRealizedRr: averageRealizedRrFromTrades(row.rows),
      }
    })
    .sort((a, b) => b.totalPnL - a.totalPnL)
}

function parseHourFromEntryOrExit(timeSource: unknown): number | null {
  if (timeSource == null || timeSource === "") return null
  const raw = String(timeSource).trim()
  if (!raw) return null
  const date = new Date(raw)
  if (!Number.isNaN(date.getTime())) {
    return easternHour(date)
  }
  const m = raw.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  if (!m) return null
  const h = parseInt(m[1], 10)
  if (!Number.isFinite(h) || h < 0 || h > 23) return null
  return h
}

function analyzeTradingHours(trades: CoachTradeRow[]): CoachTradingHoursSummary | null {
  const hourly: Record<number, { trades: number; net: number }> = {}
  for (const trade of trades) {
    const timeSource = resolveDashboardTradeTimeSource(trade)
    if (!timeSource) continue
    const hour = parseHourFromEntryOrExit(timeSource)
    if (hour == null) continue
    const pnl = knownPnl(trade.pnl)
    if (pnl == null) continue
    const bucket = hourly[hour] ?? { trades: 0, net: 0 }
    bucket.trades += 1
    bucket.net += pnl
    hourly[hour] = bucket
  }
  const keys = Object.keys(hourly)
  if (keys.length === 0) return null
  const rows = keys
    .map((h) => {
      const hour = Number(h)
      const b = hourly[hour]
      return {
        hour,
        trades: b.trades,
        netPnL: b.net,
        avgPnL: b.trades ? b.net / b.trades : null,
      }
    })
    .sort((a, b) => b.netPnL - a.netPnL)

  return {
    hourlyNetPnl: rows,
    bestHour: rows[0]?.hour ?? null,
    worstHour: rows[rows.length - 1]?.hour ?? null,
    hasValidData: rows.length > 1,
  }
}

function analyzeWeekdays(trades: CoachTradeRow[]): CoachPerformanceGroupRow[] {
  const buckets = new Map<string, CoachTradeRow[]>()
  for (const t of trades) {
    const resolved = resolveDashboardTradeTimeSource(t)
    if (!resolved) continue
    const day = getTradingWeekday(resolved)
    if (!day) continue
    const list = buckets.get(day) ?? []
    list.push(t)
    buckets.set(day, list)
  }
  const out: CoachPerformanceGroupRow[] = []
  for (const [day, rows] of buckets) {
    const agg = aggregateByKey(rows, () => day, (k) => k)
    out.push(...agg)
  }
  return out.sort((a, b) => b.totalPnL - a.totalPnL)
}

function pickCombinedExtreme(
  rows: CoachCombinedSetupRow[],
  mode: "best" | "worst"
): CoachCombinedSetupRow | null {
  const meaningful = rows.filter(
    (row) => !row.comboKey.includes("—") && !row.comboKey.includes("undefined")
  )
  const ranked = meaningful.map((row) => ({
    ...row,
    avgPnL: row.avgPnL ?? 0,
    trades: row.trades,
  }))
  return qualifiedExtreme(ranked, mode)
}

export function buildDashboardCoachAnalytics(
  trades: CoachTradeRow[]
): DashboardCoachAnalytics {
  const strategyRows = aggregateByKey(
    trades,
    (t) => {
      const s = String(t.strategy ?? "").trim()
      return s || null
    },
    (k) => k
  )

  const symbolRows = aggregateByKey(
    trades,
    (t) => {
      const s = String(t.ticker ?? "").trim()
      return s ? s.toUpperCase() : null
    },
    (k) => k
  )

  const sessionRows = aggregateByKey(
    trades,
    (t) => {
      const s = String(t.session ?? "").trim()
      return s || null
    },
    (k) => k
  )

  const directionRows = aggregateByKey(
    trades,
    (t) => {
      const s = String(t.direction ?? "").trim()
      return s || null
    },
    (k) => k
  )

  const confluenceBuckets = new Map<string, CoachTradeRow[]>()
  for (const t of trades) {
    for (const tag of parseConfluenceTags(t.top_confluences)) {
      const list = confluenceBuckets.get(tag) ?? []
      list.push(t)
      confluenceBuckets.set(tag, list)
    }
  }
  const confluenceRows: CoachPerformanceGroupRow[] = [...confluenceBuckets.entries()]
    .map(([tag, rows]) => aggregateByKey(rows, () => tag, (k) => k)[0])
    .filter((row): row is CoachPerformanceGroupRow => row != null)
    .sort((a, b) => b.totalPnL - a.totalPnL)

  const combinedSetups = analyzeCombinedSetups(trades)

  return {
    strategyRows,
    symbolRows,
    sessionRows,
    weekdayRows: analyzeWeekdays(trades),
    directionRows,
    confluenceRows,
    combinedSetups,
    combinedBest: pickCombinedExtreme(combinedSetups, "best"),
    combinedWorst: pickCombinedExtreme(combinedSetups, "worst"),
    tradingHours: analyzeTradingHours(trades),
    holdTime: computeHoldTimeStats(trades),
    longShort: computeLongShortPerformance(trades),
    rrTarget: computeDashboardRrTargetAnalysis(trades),
  }
}

function fmtPct(rate: number | null): string {
  if (rate == null || !Number.isFinite(rate)) return "n/a"
  return `${(rate * 100).toFixed(1)}%`
}

function fmtMoney(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return "n/a"
  return `$${n.toFixed(2)}`
}

function formatGroupRows(
  title: string,
  rows: CoachPerformanceGroupRow[],
  limit: number
): string {
  if (rows.length === 0) {
    return `${title}: no tagged trades in this scope.`
  }
  const top = rows.slice(0, limit)
  const lines = top.map(
    (r) =>
      `  - ${r.label}: n=${r.trades} (priced=${r.pricedTrades}), net ${fmtMoney(r.totalPnL)}, avg ${fmtMoney(r.avgPnL)}, win ${fmtPct(r.winRate)}, avg planned R:R ${r.avgPlannedRr?.toFixed(2) ?? "n/a"}, avg realized R:R ${r.avgRealizedRr?.toFixed(2) ?? "n/a"}`
  )
  return `${title} (full scoped population, top ${top.length} by net P&L):\n${lines.join("\n")}`
}

export type FormatDashboardCoachAnalyticsOptions = {
  /** portfolio = full; psychology/trade = standard (no hour-by-hour unless requested) */
  detail: "full" | "standard"
  includeHours?: boolean
  includeNotes?: boolean
}

export function formatDashboardCoachAnalyticsForPrompt(
  analytics: DashboardCoachAnalytics,
  options: FormatDashboardCoachAnalyticsOptions
): string {
  const sections: string[] = [
    "DASHBOARD ANALYTICS (full eligible population — authoritative; do not infer from sample rows):",
  ]

  sections.push(formatGroupRows("Named strategies / setups", analytics.strategyRows, 15))
  sections.push(formatGroupRows("Symbols", analytics.symbolRows, 12))
  sections.push(formatGroupRows("Sessions", analytics.sessionRows, 10))
  sections.push(formatGroupRows("Weekdays", analytics.weekdayRows, 7))
  sections.push(formatGroupRows("Direction (long/short tags)", analytics.directionRows, 4))

  if (analytics.combinedBest) {
    const b = analytics.combinedBest
    sections.push(
      `Strongest setup combination: ${b.label} — n=${b.trades}, net ${fmtMoney(b.totalPnL)}, avg ${fmtMoney(b.avgPnL)}, win ${fmtPct(b.winRate)}`
    )
  }
  if (analytics.combinedWorst) {
    const w = analytics.combinedWorst
    sections.push(
      `Weakest setup combination: ${w.label} — n=${w.trades}, net ${fmtMoney(w.totalPnL)}, avg ${fmtMoney(w.avgPnL)}, win ${fmtPct(w.winRate)}`
    )
  }
  if (analytics.combinedSetups.length > 0) {
    const lines = analytics.combinedSetups.slice(0, 8).map(
      (r) => `  - ${r.label}: n=${r.trades}, net ${fmtMoney(r.totalPnL)}, win ${fmtPct(r.winRate)}`
    )
    sections.push(`Setup combinations (ranked):\n${lines.join("\n")}`)
  }

  if (analytics.confluenceRows.length > 0) {
    sections.push(formatGroupRows("Confluence / setup tags", analytics.confluenceRows, 12))
  }

  const ls = analytics.longShort
  if (ls.hasDirectionData) {
    const long = ls.long
    const short = ls.short
    sections.push(
      [
        "Long vs short (scoped):",
        long
          ? `  Long: n=${long.totalTrades}, net ${fmtMoney(long.totalPnL)}, win ${long.winRate.toFixed(1)}%, avg R:R ${long.avgRR?.toFixed(2) ?? "n/a"}`
          : "  Long: n/a",
        short
          ? `  Short: n=${short.totalTrades}, net ${fmtMoney(short.totalPnL)}, win ${short.winRate.toFixed(1)}%, avg R:R ${short.avgRR?.toFixed(2) ?? "n/a"}`
          : "  Short: n/a",
        `  Edge summary: ${ls.directionEdge.message}`,
      ].join("\n")
    )
  }

  const ht = analytics.holdTime
  if (ht.hasDurationData) {
    sections.push(
      [
        "Hold duration:",
        `  Trades with duration: ${ht.tradesWithDuration}`,
        `  Avg hold (all): ${ht.avgHoldSeconds != null ? `${Math.round(ht.avgHoldSeconds / 60)} min` : "n/a"}`,
        `  Winners avg hold: ${ht.winningAvgHoldSeconds != null ? `${Math.round(ht.winningAvgHoldSeconds / 60)} min` : "n/a"}`,
        `  Losers avg hold: ${ht.losingAvgHoldSeconds != null ? `${Math.round(ht.losingAvgHoldSeconds / 60)} min` : "n/a"}`,
      ].join("\n")
    )
  }

  const rr = analytics.rrTarget
  sections.push(
    [
      "Targeted vs realized R:R (Dashboard R:R targeting engine):",
      `  Trades in scope: ${rr.tradeCount}, paired target+max: ${rr.pairedCount}`,
      rr.avgTargetRr != null ? `  Avg planned/target R:R: ${rr.avgTargetRr.toFixed(2)}` : "",
      rr.avgMaxRrReached != null ? `  Avg max R:R reached: ${rr.avgMaxRrReached.toFixed(2)}` : "",
      rr.headline ? `  ${rr.headline}` : "",
      rr.bullets.length ? rr.bullets.map((b) => `  - ${b}`).join("\n") : "",
    ]
      .filter(Boolean)
      .join("\n")
  )

  if (
    (options.detail === "full" || options.includeHours) &&
    analytics.tradingHours
  ) {
    const h = analytics.tradingHours
    if (h.hasValidData) {
      const lines = h.hourlyNetPnl
        .slice(0, 12)
        .map(
          (row) =>
            `  - ${row.hour}:00 ET: n=${row.trades}, net ${fmtMoney(row.netPnL)}, avg ${fmtMoney(row.avgPnL)}`
        )
      sections.push(`Trading hours (ET net P&L, top buckets):\n${lines.join("\n")}`)
    }
  }

  return sections.join("\n\n")
}