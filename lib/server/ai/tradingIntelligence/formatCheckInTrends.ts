import type { TraderDailyCheckIn } from "@/lib/dailyCheckIn/types"
import { knownPnl } from "@/lib/analytics/knownPnl"
import type { DashboardPortfolioTradeRow } from "@/lib/server/ai/dashboardPortfolioTradeFilters"
import { psychologyTradeDateKey } from "@/lib/psychology/tradeDateKey"

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null
  return nums.reduce((s, n) => s + n, 0) / nums.length
}

export function formatDailyCheckInTrendsForTradeCoach(input: {
  checkIns: TraderDailyCheckIn[]
  rawTrades: DashboardPortfolioTradeRow[]
  anchorTrade: Record<string, unknown>
  maxRecentDays?: number
}): string {
  const maxRecent = input.maxRecentDays ?? 14
  const sorted = [...input.checkIns].sort((a, b) =>
    a.checkInDate.localeCompare(b.checkInDate)
  )
  if (sorted.length === 0) {
    return "DAILY CHECK-IN TRENDS: No check-ins in scope."
  }

  const recent = sorted.slice(-maxRecent)
  const stress = recent
    .map((c) => c.stressLevel)
    .filter((n): n is number => n != null && Number.isFinite(n))
  const energy = recent
    .map((c) => c.energyLevel)
    .filter((n): n is number => n != null && Number.isFinite(n))
  const sleep = recent
    .map((c) => c.sleepHours)
    .filter((n): n is number => n != null && Number.isFinite(n))

  const dayKey = psychologyTradeDateKey({
    trade_date: input.anchorTrade.trade_date as string | null,
    entry_time: input.anchorTrade.entry_time as string | null,
    created_at: input.anchorTrade.created_at as string | null,
  })
  const anchorDay = sorted.find((c) => c.checkInDate === dayKey)

  const pnlByDay = new Map<string, number>()
  for (const t of input.rawTrades) {
    const key = psychologyTradeDateKey({
      trade_date: t.trade_date ?? t.date,
      entry_time: t.entry_time,
      created_at: t.created_at,
    })
    const pnl = knownPnl(t.pnl)
    if (!key || pnl == null) continue
    pnlByDay.set(key, (pnlByDay.get(key) ?? 0) + pnl)
  }

  const matchedDays = recent.filter((c) => pnlByDay.has(c.checkInDate))
  const highStressDays = matchedDays.filter(
    (c) => (c.stressLevel ?? 0) >= 4
  ).length
  const lowSleepDays = matchedDays.filter(
    (c) => (c.sleepHours ?? 99) < 6
  ).length

  const lines = [
    "DAILY CHECK-IN TRENDS (scoped population, correlation not causation):",
    `Check-ins in scope: ${sorted.length} (recent window n=${recent.length}).`,
    avg(stress) != null
      ? `Recent avg stress (1-5): ${avg(stress)!.toFixed(1)}`
      : "Recent avg stress: n/a",
    avg(energy) != null
      ? `Recent avg energy (1-5): ${avg(energy)!.toFixed(1)}`
      : "Recent avg energy: n/a",
    avg(sleep) != null
      ? `Recent avg sleep hours: ${avg(sleep)!.toFixed(1)}`
      : "Recent avg sleep hours: n/a",
    matchedDays.length > 0
      ? `Days with both check-in + trade in window: n=${matchedDays.length}; high stress (4-5) on ${highStressDays}; sleep <6h on ${lowSleepDays}.`
      : "Few matched check-in + trade days in recent window.",
  ]

  if (anchorDay) {
    lines.push(
      `Anchor trade day (${dayKey}): stress=${anchorDay.stressLevel ?? "n/a"}, energy=${anchorDay.energyLevel ?? "n/a"}, sleep=${anchorDay.sleepHours ?? "n/a"}h.`
    )
  } else {
    lines.push(
      `Anchor trade day (${dayKey}): no check-in logged (not missing as zero).`
    )
  }

  return lines.join("\n")
}