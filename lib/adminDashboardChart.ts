import type { DailyCountPoint } from "./adminAnalytics.ts"

export type AdminOverviewChartPoint = {
  day: string
  registrations: number
  trades: number
  posts: number
}

function sortByDay(points: DailyCountPoint[]): DailyCountPoint[] {
  return [...points].sort((a, b) => String(a.day).localeCompare(String(b.day)))
}

function indexByDay(points: DailyCountPoint[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const p of points) {
    const day = String(p.day).trim()
    if (!day) continue
    map.set(day, p.count)
  }
  return map
}

/** Merge bundle series for compact overview charts (no fabricated points). */
export function mergeAdminOverviewChartSeries(
  usersPerDay: DailyCountPoint[],
  tradesPerDay: DailyCountPoint[],
  postsPerDay: DailyCountPoint[]
): AdminOverviewChartPoint[] {
  const days = new Set<string>()
  for (const p of [...usersPerDay, ...tradesPerDay, ...postsPerDay]) {
    const day = String(p.day).trim()
    if (day) days.add(day)
  }
  const sortedDays = [...days].sort()
  const users = indexByDay(sortByDay(usersPerDay))
  const trades = indexByDay(sortByDay(tradesPerDay))
  const posts = indexByDay(sortByDay(postsPerDay))

  return sortedDays.map((day) => ({
    day,
    registrations: users.get(day) ?? 0,
    trades: trades.get(day) ?? 0,
    posts: posts.get(day) ?? 0,
  }))
}

/** Short axis label from RPC day string (YYYY-MM-DD). */
export function formatOverviewChartDayLabel(day: string): string {
  const trimmed = String(day).trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed
  const d = new Date(`${trimmed}T12:00:00.000Z`)
  if (Number.isNaN(d.getTime())) return trimmed
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" })
}

export function formatAdminMetricInteger(value: number): string {
  if (!Number.isFinite(value)) return "—"
  return Math.round(value).toLocaleString()
}