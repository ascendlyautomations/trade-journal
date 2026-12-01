import { easternHour, knownPnl } from "@/lib/analytics/knownPnl"
import type { DashboardTradeDateFields } from "@/lib/dashboardTradeDate"
import { getESTDateKey, getTradingDayKey } from "@/lib/formatDate"

const EST_TIMEZONE = "America/New_York"

/** Heatmap column order (matches native `DashboardChartMetrics.weekdayHeatmapBars`). */
export const DASHBOARD_WEEKDAY_HEATMAP_LABELS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const

export type DashboardWeekdayHeatmapLabel =
  (typeof DASHBOARD_WEEKDAY_HEATMAP_LABELS)[number]

/** `Calendar` weekday: 1 = Sunday … 7 = Saturday (native `TradeHistoryLaunchSeed`). */
const CALENDAR_WEEKDAY_TO_HEATMAP_INDEX: Record<number, number> = {
  2: 0,
  3: 1,
  4: 2,
  5: 3,
  6: 4,
  7: 5,
  1: 6,
}

export type DashboardChartBarPoint = {
  id: string
  label: string
  value: number
  tradeCount: number
  winRate: number | null
  /** Eastern entry hour 0–23 when applicable. */
  hourET?: number
  /** Calendar weekday 1–7 for drilldown when applicable. */
  calendarWeekday?: number
}

export type WeekdayHeatmapSummary = {
  points: DashboardChartBarPoint[]
  hasActivity: boolean
  bestLabel: DashboardWeekdayHeatmapLabel | null
  worstLabel: DashboardWeekdayHeatmapLabel | null
}

export type TradingHoursHeatmapSummary = {
  points: DashboardChartBarPoint[]
  hasHourActivity: boolean
  bestHour: number | null
  worstHour: number | null
  bestPnL: number | null
  worstPnL: number | null
  peakHour: number | null
  peakPnL: number | null
}

type TradeRow = DashboardTradeDateFields & { pnl?: unknown }

/**
 * Entry time only for dashboard weekday/hour charts (native `entryAt` semantics).
 * Does not fall back to exit_time, trade_date, or created_at.
 */
export function resolveChartEntryTimeSource(
  trade: DashboardTradeDateFields
): string | null {
  const timeRaw = trade.entry_time
  if (timeRaw == null || String(timeRaw).trim() === "") return null

  const tr = String(timeRaw).trim()
  const direct = new Date(tr)
  if (!Number.isNaN(direct.getTime())) return tr

  const base = trade.created_at ?? trade.date
  if (!base) return null

  const dayKey = getESTDateKey(String(base))
  if (!dayKey) return null

  const m = tr.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  if (!m) return null

  const hh = m[1].padStart(2, "0")
  const mm = m[2].padStart(2, "0")
  const ss = (m[3] ?? "00").padStart(2, "0")
  return `${dayKey}T${hh}:${mm}:${ss}`
}

/** Futures trading-day key from entry time only. */
export function getChartEntryTradingDayKey(
  trade: DashboardTradeDateFields
): string | null {
  const src = resolveChartEntryTimeSource(trade)
  if (!src) return null
  return getTradingDayKey(src)
}

/** Calendar weekday (1=Sun … 7=Sat) from futures trading day of entry. */
export function futuresCalendarWeekdayFromEntryTrade(
  trade: DashboardTradeDateFields
): number | null {
  const key = getChartEntryTradingDayKey(trade)
  if (!key) return null
  return tradingDayKeyToCalendarWeekday(key)
}

export function tradingDayKeyToCalendarWeekday(key: string): number | null {
  const parts = key.split("-").map((p) => Number(p))
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null
  const [y, m, d] = parts
  const probe = new Date(Date.UTC(y, m - 1, d, 16, 0, 0))
  const long = probe.toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: EST_TIMEZONE,
  })
  const map: Record<string, number> = {
    Sunday: 1,
    Monday: 2,
    Tuesday: 3,
    Wednesday: 4,
    Thursday: 5,
    Friday: 6,
    Saturday: 7,
  }
  return map[long] ?? null
}

export function calendarWeekdayForHeatmapLabel(
  label: string
): number | null {
  switch (label) {
    case "Sun":
      return 1
    case "Mon":
      return 2
    case "Tue":
      return 3
    case "Wed":
      return 4
    case "Thu":
      return 5
    case "Fri":
      return 6
    case "Sat":
      return 7
    default:
      return null
  }
}

/** Eastern entry hour 0–23; null when entry cannot be resolved. */
export function entryHourETFromTrade(trade: DashboardTradeDateFields): number | null {
  const src = resolveChartEntryTimeSource(trade)
  if (!src) return null

  const date = new Date(src)
  if (!Number.isNaN(date.getTime())) {
    return easternHour(date)
  }

  const m = src.match(/T(\d{1,2}):(\d{2})/)
  if (!m) return null
  const h = Number(m[1])
  if (!Number.isFinite(h) || h < 0 || h > 23) return null
  return h
}

export function tradeMatchesFuturesWeekdayHeatmapLabel(
  trade: DashboardTradeDateFields,
  label: DashboardWeekdayHeatmapLabel
): boolean {
  const calendar = calendarWeekdayForHeatmapLabel(label)
  if (calendar == null) return false
  const tradeWeekday = futuresCalendarWeekdayFromEntryTrade(trade)
  return tradeWeekday === calendar
}

export function tradeMatchesEntryHourET(
  trade: DashboardTradeDateFields,
  hour: number
): boolean {
  const entryHour = entryHourETFromTrade(trade)
  return entryHour === hour
}

const ACTIVITY_EPSILON = 0.01

function isWinPnl(pnl: number): boolean {
  return pnl > ACTIVITY_EPSILON
}

export function aggregateWeekdayHeatmap(
  trades: readonly TradeRow[]
): WeekdayHeatmapSummary {
  const pnlMap = new Array<number>(7).fill(0)
  const countMap = new Array<number>(7).fill(0)
  const winsMap = new Array<number>(7).fill(0)

  for (const trade of trades) {
    const calendarWeekday = futuresCalendarWeekdayFromEntryTrade(trade)
    if (calendarWeekday == null) continue
    const index = CALENDAR_WEEKDAY_TO_HEATMAP_INDEX[calendarWeekday]
    if (index == null) continue

    const pnl = knownPnl(trade.pnl)
    if (pnl == null) continue

    pnlMap[index] += pnl
    countMap[index] += 1
    if (isWinPnl(pnl)) winsMap[index] += 1
  }

  const points: DashboardChartBarPoint[] = DASHBOARD_WEEKDAY_HEATMAP_LABELS.map(
    (label, index) => {
      const count = countMap[index]
      const wins = winsMap[index]
      return {
        id: label,
        label,
        value: pnlMap[index],
        tradeCount: count,
        winRate: count > 0 ? (wins / count) * 100 : null,
        calendarWeekday: calendarWeekdayForHeatmapLabel(label) ?? undefined,
      }
    }
  )

  const hasActivity = points.some((p) => Math.abs(p.value) > ACTIVITY_EPSILON)

  const ranked = [...points].filter((p) => Math.abs(p.value) > ACTIVITY_EPSILON)
  const best =
    ranked.length > 0
      ? ranked.reduce((a, b) => (a.value >= b.value ? a : b))
      : null
  const worst =
    ranked.length > 0
      ? ranked.reduce((a, b) => (a.value <= b.value ? a : b))
      : null

  return {
    points,
    hasActivity,
    bestLabel:
      best && best.value > ACTIVITY_EPSILON
        ? (best.label as DashboardWeekdayHeatmapLabel)
        : null,
    worstLabel:
      worst && worst.value < -ACTIVITY_EPSILON
        ? (worst.label as DashboardWeekdayHeatmapLabel)
        : null,
  }
}

export function aggregateHourHeatmap(
  trades: readonly TradeRow[]
): TradingHoursHeatmapSummary {
  const pnlMap = new Array<number>(24).fill(0)
  const countMap = new Array<number>(24).fill(0)
  const winsMap = new Array<number>(24).fill(0)

  for (const trade of trades) {
    const hour = entryHourETFromTrade(trade)
    if (hour == null) continue

    const pnl = knownPnl(trade.pnl)
    if (pnl == null) continue

    pnlMap[hour] += pnl
    countMap[hour] += 1
    if (isWinPnl(pnl)) winsMap[hour] += 1
  }

  const points: DashboardChartBarPoint[] = Array.from({ length: 24 }, (_, hour) => {
    const count = countMap[hour]
    const wins = winsMap[hour]
    const label = String(hour).padStart(2, "0")
    return {
      id: label,
      label,
      value: pnlMap[hour],
      tradeCount: count,
      winRate: count > 0 ? (wins / count) * 100 : null,
      hourET: hour,
    }
  })

  const hasHourActivity = points.some((p) => Math.abs(p.value) > ACTIVITY_EPSILON)

  const activeHours = points.filter((p) => Math.abs(p.value) > ACTIVITY_EPSILON)
  const peak =
    activeHours.length > 0
      ? activeHours.reduce((a, b) =>
          Math.abs(b.value) > Math.abs(a.value) ? b : a
        )
      : null

  let bestHour: number | null = null
  let worstHour: number | null = null
  let bestPnL: number | null = null
  let worstPnL: number | null = null

  const populated = points.filter((p) => p.tradeCount > 0)
  if (populated.length > 1) {
    const best = populated.reduce((a, b) => (a.value >= b.value ? a : b))
    const worst = populated.reduce((a, b) => (a.value <= b.value ? a : b))
    bestHour = best.hourET ?? null
    worstHour = worst.hourET ?? null
    bestPnL = best.value
    worstPnL = worst.value
  } else if (populated.length === 1) {
    bestHour = populated[0].hourET ?? null
    bestPnL = populated[0].value
  }

  return {
    points,
    hasHourActivity,
    bestHour,
    worstHour,
    bestPnL,
    worstPnL,
    peakHour: peak?.hourET ?? null,
    peakPnL: peak?.value ?? null,
  }
}

/** Legacy Mon–Fri series for line chart consumers. */
export function weekdayLineSeriesFromHeatmap(
  summary: WeekdayHeatmapSummary
): { day: string; pnl: number }[] {
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri"] as const
  return labels.map((day) => ({
    day,
    pnl: summary.points.find((p) => p.label === day)?.value ?? 0,
  }))
}

export type TradingHoursChartSummary = TradingHoursHeatmapSummary & {
  hourlyMap: Record<number, number>
  hasValidTradingHoursData: boolean
}

/** Legacy hourlyMap adapter for older consumers. */
export function tradingHoursSummaryAdapter(
  heatmap: TradingHoursHeatmapSummary | null
): TradingHoursChartSummary | null {
  if (!heatmap) return null
  const hourlyMap: Record<number, number> = {}
  for (const point of heatmap.points) {
    if (point.hourET != null) hourlyMap[point.hourET] = point.value
  }
  return {
    ...heatmap,
    hourlyMap,
    hasValidTradingHoursData: heatmap.hasHourActivity,
  }
}