import { accountIdFromDashboardAccountFilterKey } from "@/app/components/dashboard/dashboardGearUtils"
import { accountRowVisibleInAnalyticsFilters } from "@/lib/tradeAccountVisibility"
import type { PayoutHistoryItem } from "@/lib/payoutHistory"
import type { DashboardAccountRow } from "@/app/components/dashboard/dashboardTypes"
import { isCopyGroupFilterValue } from "@/lib/tradeAccountSelection"

export type DashboardPayoutScopeInput = {
  accountFilter: string
  accountTypeFilter: string
  timeFilter: string
  selectedDate: string
  customRangeStart: string
  customRangeEnd: string
  accountById: Record<string, DashboardAccountRow | null | undefined>
  copyGroupAccountIds?: readonly string[]
  now?: Date
}

function payoutMatchesDashboardTime(
  item: PayoutHistoryItem,
  scope: DashboardPayoutScopeInput
): boolean {
  const ms = item.dateMs
  if (!Number.isFinite(ms) || ms <= 0) return false
  const date = new Date(ms)
  const now = scope.now ?? new Date()

  const selected = scope.selectedDate.trim()
  if (selected) {
    const key = date.toISOString().slice(0, 10)
    return key === selected
  }

  const customStart = scope.customRangeStart.trim()
  const customEnd = scope.customRangeEnd.trim()
  if (customStart && customEnd) {
    const startMs = Date.parse(`${customStart}T00:00:00.000Z`)
    const endMs = Date.parse(`${customEnd}T23:59:59.999Z`)
    if (Number.isFinite(startMs) && Number.isFinite(endMs)) {
      return ms >= startMs && ms <= endMs
    }
  }

  const tf = scope.timeFilter.trim().toLowerCase()
  if (!tf || tf === "all") return true

  const startOfDay = (d: Date) =>
    new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))

  const today = startOfDay(now)
  const itemDay = startOfDay(date)

  switch (tf) {
    case "7d":
      return itemDay >= new Date(today.getTime() - 6 * 86_400_000)
    case "30d":
      return itemDay >= new Date(today.getTime() - 29 * 86_400_000)
    case "90d":
      return itemDay >= new Date(today.getTime() - 89 * 86_400_000)
    case "ytd": {
      const ytdStart = new Date(Date.UTC(today.getUTCFullYear(), 0, 1))
      return itemDay >= ytdStart
    }
    case "1y":
      return itemDay >= new Date(today.getTime() - 364 * 86_400_000)
    default:
      return true
  }
}

function accountMatchesDashboardMode(
  account: DashboardAccountRow | null | undefined,
  accountTypeFilter: string
): boolean {
  const selected = accountTypeFilter.trim().toLowerCase()
  if (!selected || selected === "all") return true
  if (!account) return false
  const mode = String(account.mode ?? account.category ?? "")
    .trim()
    .toLowerCase()
  return mode === selected
}

/** Dashboard payout totals — combined All Accounts excludes hidden accounts; per-account scope unchanged. */
export function filterPayoutHistoryForDashboardScope(
  items: readonly PayoutHistoryItem[],
  scope: DashboardPayoutScopeInput
): PayoutHistoryItem[] {
  return items.filter((item) => {
    const accountId = String(item.accountId ?? "").trim()
    const accountRow = accountId ? scope.accountById[accountId] : undefined

    if (isCopyGroupFilterValue(scope.accountFilter)) {
      const linked = scope.copyGroupAccountIds ?? []
      if (!accountId || !linked.includes(accountId)) return false
    } else if (!scope.accountFilter || scope.accountFilter === "all") {
      if (accountId && !accountRowVisibleInAnalyticsFilters(accountRow ?? {})) {
        return false
      }
    } else {
      const scopedAccountId = accountIdFromDashboardAccountFilterKey(scope.accountFilter)
      if (!scopedAccountId || accountId !== scopedAccountId) {
        return false
      }
    }

    if (!accountMatchesDashboardMode(accountRow, scope.accountTypeFilter)) {
      return false
    }

    return payoutMatchesDashboardTime(item, scope)
  })
}

export function dashboardPayoutTotalFromHistory(
  items: readonly PayoutHistoryItem[],
  scope: DashboardPayoutScopeInput
): number {
  const scoped = filterPayoutHistoryForDashboardScope(items, scope)
  return scoped.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
}