import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import { getDashboardTradingDayKey } from "@/lib/dashboardTradeDate"
import { mapCheckInRow } from "@/lib/dailyCheckIn/repository"
import type { TraderDailyCheckIn } from "@/lib/dailyCheckIn/types"
import type { ResolvedPortfolioScope } from "@/lib/server/ai/aiPortfolioScopeResolve"

type Db = SupabaseClient<Database>

export type PsychologyCheckInsLoadResult = {
  checkIns: TraderDailyCheckIn[]
  /** Loaded successfully (may be zero rows). */
  status: "ok" | "empty" | "error"
  error?: string
  /** Trading-day keys derived from scoped trades (6 PM ET rollover). */
  tradeDayKeys: string[]
}

function tradingDayKeysFromTrades(
  trades: ReadonlyArray<Record<string, unknown>>
): string[] {
  const keys = new Set<string>()
  for (const trade of trades) {
    const key = getDashboardTradingDayKey(trade)
    if (key) keys.add(key)
  }
  return [...keys].sort()
}

function filterCheckInsToResolvedInterval(
  checkIns: TraderDailyCheckIn[],
  resolved: Pick<
    ResolvedPortfolioScope,
    "resolvedStartDate" | "resolvedEndDate"
  >
): TraderDailyCheckIn[] {
  return checkIns.filter((c) => {
    if (!resolved.resolvedStartDate && !resolved.resolvedEndDate) return true
    if (
      resolved.resolvedStartDate &&
      c.checkInDate < resolved.resolvedStartDate
    ) {
      return false
    }
    if (resolved.resolvedEndDate && c.checkInDate > resolved.resolvedEndDate) {
      return false
    }
    return true
  })
}

/**
 * Service-role check-in load for AI coaches.
 * Ownership: `userId` must come from the authenticated BFF request only.
 * Scope: only dates that appear on trades already filtered to the active portfolio scope
 * (account, copy-trading, date window, visibility — applied before call).
 */
export async function fetchPsychologyCheckInsForCoach(
  db: Db,
  userId: string,
  scopedTrades: ReadonlyArray<Record<string, unknown>>,
  resolved: Pick<
    ResolvedPortfolioScope,
    "resolvedStartDate" | "resolvedEndDate"
  >
): Promise<PsychologyCheckInsLoadResult> {
  const tradeDayKeys = tradingDayKeysFromTrades(scopedTrades)
  if (tradeDayKeys.length === 0) {
    return { checkIns: [], status: "empty", tradeDayKeys }
  }

  const { data, error } = await db
    .from("trader_daily_check_ins")
    .select(
      "id,user_id,check_in_date,sleep_hours,sleep_quality,morning_rating,stress_level,energy_level,focus_level,notes,created_at,updated_at"
    )
    .eq("user_id", userId)
    .in("check_in_date", tradeDayKeys)

  if (error) {
    return {
      checkIns: [],
      status: "error",
      error: error.message,
      tradeDayKeys,
    }
  }

  const mapped = (data ?? [])
    .map((row) => mapCheckInRow(row))
    .filter((row): row is TraderDailyCheckIn => row != null)

  const inRange = filterCheckInsToResolvedInterval(mapped, resolved)

  return {
    checkIns: inRange,
    status: inRange.length > 0 ? "ok" : "empty",
    tradeDayKeys,
  }
}