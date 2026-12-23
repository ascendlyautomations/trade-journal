import type { PayoutHistoryAccount, PayoutHistoryItem } from "@/lib/payoutHistory"
import {
  buildAccountFilterOptionsFromRows,
  type AccountRowForDisplay,
} from "@/lib/tradeAccountDisplay"
export function accountIdFromWithdrawalsAccountFilter(
  accountFilter: string
): string | null {
  if (!accountFilter || accountFilter === "all") return null
  const segments = accountFilter.split("|")
  const id = segments[segments.length - 1]?.trim()
  return id || null
}

export function payoutHistoryItemDateKey(item: PayoutHistoryItem): string {
  if (item.payoutDate && /^\d{4}-\d{2}-\d{2}$/.test(item.payoutDate)) {
    return item.payoutDate
  }
  const ms = item.dateMs
  if (!Number.isFinite(ms) || ms <= 0) return ""
  const d = new Date(ms)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, "0")
  const day = String(d.getUTCDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export function payoutHistoryItemChartDate(item: PayoutHistoryItem): string {
  const key = payoutHistoryItemDateKey(item)
  return key ? `${key}T12:00:00.000Z` : new Date(item.dateMs).toISOString()
}

export function filterPayoutHistoryByAccountFilter(
  items: readonly PayoutHistoryItem[],
  accountFilter: string
): PayoutHistoryItem[] {
  const accountId = accountIdFromWithdrawalsAccountFilter(accountFilter)
  if (!accountId) return [...items]
  return items.filter((item) => item.accountId === accountId)
}

export type WithdrawalCumulativeChartPoint = {
  date: string
  dateKey: string
  cumulative: number
  /** Withdrawal amount at this step (0 for the baseline point). */
  stepAmount: number
}

export function buildCumulativeWithdrawalChartPoints(
  items: readonly PayoutHistoryItem[]
): WithdrawalCumulativeChartPoint[] {
  const sorted = [...items].sort((a, b) => {
    const diff = a.dateMs - b.dateMs
    if (diff !== 0) return diff
    return a.id.localeCompare(b.id)
  })
  if (sorted.length === 0) return []

  const points: WithdrawalCumulativeChartPoint[] = []
  const firstKey = payoutHistoryItemDateKey(sorted[0])
  if (firstKey) {
    points.push({
      date: `${firstKey}T12:00:00.000Z`,
      dateKey: firstKey,
      cumulative: 0,
      stepAmount: 0,
    })
  }

  let cumulative = 0
  for (const item of sorted) {
    cumulative += item.amount
    const dateKey = payoutHistoryItemDateKey(item)
    points.push({
      date: payoutHistoryItemChartDate(item),
      dateKey,
      cumulative,
      stepAmount: item.amount,
    })
  }
  return points
}

export type WithdrawalsByDateEntry = {
  dateKey: string
  total: number
  count: number
}

export function groupWithdrawalsByDateKey(
  items: readonly PayoutHistoryItem[]
): Map<string, WithdrawalsByDateEntry> {
  const map = new Map<string, WithdrawalsByDateEntry>()
  for (const item of items) {
    const dateKey = payoutHistoryItemDateKey(item)
    if (!dateKey) continue
    const prev = map.get(dateKey) ?? { dateKey, total: 0, count: 0 }
    prev.total += item.amount
    prev.count += 1
    map.set(dateKey, prev)
  }
  return map
}

export function buildWithdrawalsAccountFilterOptions(
  accounts: readonly PayoutHistoryAccount[]
) {
  const rows: AccountRowForDisplay[] = accounts.map((account) => ({
    id: account.id,
    name: account.name ?? "Account",
    mode:
      account.mode != null && account.mode !== ""
        ? String(account.mode)
        : null,
    account_size: null,
    account_number: account.account_number ?? null,
  }))
  return buildAccountFilterOptionsFromRows(rows)
}

export function filterPayoutHistoryBySelectedDate(
  items: readonly PayoutHistoryItem[],
  selectedDateKey: string | null
): PayoutHistoryItem[] {
  if (!selectedDateKey) return [...items]
  return items.filter(
    (item) => payoutHistoryItemDateKey(item) === selectedDateKey
  )
}

function payoutUtcDateKeyFromNow(now: Date): string {
  const y = now.getUTCFullYear()
  const m = String(now.getUTCMonth() + 1).padStart(2, "0")
  const day = String(now.getUTCDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function addDaysToDateKey(dateKey: string, dayDelta: number): string {
  const ms = Date.parse(`${dateKey}T12:00:00.000Z`) + dayDelta * 86_400_000
  return payoutUtcDateKeyFromNow(new Date(ms))
}

export const WITHDRAWALS_TIMEFRAME_OPTIONS = [
  { label: "All Time", value: "all" },
  { label: "Today", value: "daily" },
  { label: "This Week", value: "weekly" },
  { label: "This Month", value: "monthly" },
  { label: "Last 30 Days", value: "30d" },
  { label: "Last 90 Days", value: "90d" },
  { label: "This Year", value: "yearly" },
  { label: "Custom", value: "custom" },
] as const

export type WithdrawalsTimeframeScope = {
  timeFilter: string
  customRangeStart: string
  customRangeEnd: string
  now?: Date
}

/** Filters by payout / withdrawal date (`payout_date` or cycle display instant), not record created_at. */
export function filterPayoutHistoryByTimeframe(
  items: readonly PayoutHistoryItem[],
  scope: WithdrawalsTimeframeScope
): PayoutHistoryItem[] {
  const now = scope.now ?? new Date()
  const todayKey = payoutUtcDateKeyFromNow(now)
  const tf = scope.timeFilter.trim().toLowerCase() || "all"

  if (tf === "all") return [...items]

  if (tf === "custom") {
    const start = scope.customRangeStart.trim()
    const end = scope.customRangeEnd.trim()
    if (!start || !end) return [...items]
    return items.filter((item) => {
      const key = payoutHistoryItemDateKey(item)
      return key && key >= start && key <= end
    })
  }

  return items.filter((item) => {
    const key = payoutHistoryItemDateKey(item)
    if (!key) return false

    switch (tf) {
      case "daily":
        return key === todayKey
      case "weekly":
      case "7d":
        return key >= addDaysToDateKey(todayKey, -6)
      case "monthly":
        return key.slice(0, 7) === todayKey.slice(0, 7)
      case "30d":
        return key >= addDaysToDateKey(todayKey, -29)
      case "90d":
        return key >= addDaysToDateKey(todayKey, -89)
      case "yearly":
        return key.slice(0, 4) === todayKey.slice(0, 4)
      case "1y":
        return key >= addDaysToDateKey(todayKey, -364)
      default:
        return true
    }
  })
}

export function withdrawalsTimeframeSelectValue(
  timeFilter: string,
  customRangeStart: string,
  customRangeEnd: string
): string {
  if (
    timeFilter === "custom" &&
    customRangeStart.trim() &&
    customRangeEnd.trim()
  ) {
    return "custom"
  }
  return timeFilter || "all"
}
