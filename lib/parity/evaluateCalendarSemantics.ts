import {
  analyticsCalendarDay,
  analyticsLegacyTradingDayKey,
} from "../analytics/analyticsCalendarDay.ts"
import { getPropfirmTradingDay } from "../propfirmMetrics.ts"
import type { ParityFixtureTrade } from "./parityFixtureV1Types.ts"

export function calendarSemanticsForTrade(trade: ParityFixtureTrade): {
  analytics_calendar_day: string | null
  analytics_legacy_trading_day: string | null
  propfirm_trading_day: string | null
} {
  const times = {
    entryTime: trade.entry_time ?? null,
    exitTime: trade.exit_time ?? null,
    createdAt: trade.created_at ?? null,
  }
  return {
    analytics_calendar_day: analyticsCalendarDay(times),
    analytics_legacy_trading_day: analyticsLegacyTradingDayKey(times),
    propfirm_trading_day: getPropfirmTradingDay({
      entry_time: trade.entry_time ?? null,
      exit_time: trade.exit_time ?? null,
      created_at: trade.created_at ?? null,
    }),
  }
}