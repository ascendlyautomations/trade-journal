import { checkInDateKey } from "../dailyCheckIn/dateKey.ts"
import type { TraderDailyCheckIn } from "../dailyCheckIn/types.ts"
import { isCompleteCheckIn } from "../dailyCheckIn/validation.ts"
import { resolveDashboardTradeTimeSource } from "../dashboardTradeDate.ts"
import {
  psychologyTradeDateKey,
  type PsychologyTradeDateFields,
} from "./tradeDateKey.ts"

export type TradeCheckInContext<T extends PsychologyTradeDateFields> = {
  trade: T
  checkIn: TraderDailyCheckIn | null
  tradeDateKey: string
}

/** Last check-in wins for a duplicate date — same as iOS `uniqueKeysWithValues`. */
export function checkInsByDate(
  checkIns: readonly TraderDailyCheckIn[]
): Map<string, TraderDailyCheckIn> {
  const byDate = new Map<string, TraderDailyCheckIn>()
  for (const checkIn of checkIns) {
    byDate.set(checkIn.checkInDate, checkIn)
  }
  return byDate
}

/**
 * Check-ins are keyed by Eastern calendar date; trades use the 6 PM ET trading day.
 * After the futures rollover, match the trade to a check-in saved on the entry's calendar day.
 */
export function resolveCheckInForTrade<T extends PsychologyTradeDateFields>(
  trade: T,
  checkInsByTradingOrCalendarDate: ReadonlyMap<string, TraderDailyCheckIn>
): TraderDailyCheckIn | null {
  const tradingDayKey = psychologyTradeDateKey(trade)
  if (tradingDayKey) {
    const direct = checkInsByTradingOrCalendarDate.get(tradingDayKey)
    if (direct) return direct
  }
  const src = resolveDashboardTradeTimeSource(trade)
  if (!src) return null
  const calendarKey = checkInDateKey(new Date(src))
  if (!calendarKey) return null
  return checkInsByTradingOrCalendarDate.get(calendarKey) ?? null
}

export function correlateTradesToCheckIns<T extends PsychologyTradeDateFields>(
  trades: readonly T[],
  checkIns: readonly TraderDailyCheckIn[]
): TradeCheckInContext<T>[] {
  const byDate = checkInsByDate(checkIns)
  return trades.map((trade) => {
    const tradeDateKey = psychologyTradeDateKey(trade)
    return {
      trade,
      tradeDateKey,
      checkIn: resolveCheckInForTrade(trade, byDate),
    }
  })
}

/** Distinct futures trading days with a resolvable complete check-in (Psychology Analytics parity). */
export function countMatchedCheckInTradingDays<T extends PsychologyTradeDateFields>(
  trades: readonly T[],
  checkIns: readonly TraderDailyCheckIn[]
): { matchedTradingDays: number; tradingDays: number } {
  const byDate = checkInsByDate(checkIns.filter(isCompleteCheckIn))
  const tradingDayKeys = new Set<string>()
  const matchedTradingDays = new Set<string>()
  for (const trade of trades) {
    const key = psychologyTradeDateKey(trade)
    if (!key) continue
    tradingDayKeys.add(key)
    if (matchedTradingDays.has(key)) continue
    if (resolveCheckInForTrade(trade, byDate)) matchedTradingDays.add(key)
  }
  return {
    matchedTradingDays: matchedTradingDays.size,
    tradingDays: tradingDayKeys.size,
  }
}

/** Unique check-ins whose Eastern date appears on at least one trade. */
export function checkInsMatchingTrades<T extends PsychologyTradeDateFields>(
  trades: readonly T[],
  checkIns: readonly TraderDailyCheckIn[]
): TraderDailyCheckIn[] {
  const byDate = checkInsByDate(checkIns)
  const matched = new Map<string, TraderDailyCheckIn>()
  for (const trade of trades) {
    const key = psychologyTradeDateKey(trade)
    const checkIn = resolveCheckInForTrade(trade, byDate)
    if (!key || !checkIn || matched.has(key)) continue
    matched.set(key, checkIn)
  }
  return [...matched.values()]
}
