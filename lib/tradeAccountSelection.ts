import type { CopyTradingGroup } from "./copyTradingGroups"

export const COPY_GROUP_FILTER_PREFIX = "copygroup:"

/** Native `DashboardAccountFilterCopyTradingSupport.copyTradingAllFilterKey`. */
export const COPY_TRADING_ALL_FILTER_KEY = "copy-trading-all"

export const MANAGE_COPY_GROUPS_SETTINGS_HREF =
  "/settings#copy-trading-groups" as const

export function copyGroupFilterValue(groupId: string): string {
  return `${COPY_GROUP_FILTER_PREFIX}${groupId}`
}

export function parseCopyGroupFilterValue(
  value: string | null | undefined
): string | null {
  if (!value || !value.startsWith(COPY_GROUP_FILTER_PREFIX)) return null
  const id = value.slice(COPY_GROUP_FILTER_PREFIX.length).trim()
  return id || null
}

export function isCopyGroupFilterValue(value: string | null | undefined): boolean {
  return parseCopyGroupFilterValue(value) != null
}

export function isCopyTradingAllFilterValue(
  value: string | null | undefined
): boolean {
  const trimmed = String(value ?? "").trim()
  return trimmed === COPY_TRADING_ALL_FILTER_KEY
}

/** Union of account ids across copy-trading groups (All Copy Trading Accounts filter). */
export function resolveCopyTradingAllAccountIds(
  copyGroups: readonly CopyTradingGroup[]
): string[] {
  const ids = new Set<string>()
  for (const group of copyGroups) {
    for (const id of group.accountIds ?? []) {
      const trimmed = String(id ?? "").trim()
      if (trimmed) ids.add(trimmed)
    }
  }
  return [...ids]
}

/** Lazy-load copy groups for dashboard/trades filter pickers (Free view-only + Pro). */
export function shouldFetchCopyTradingGroupsForFilter(
  copyGroupsRequested: boolean,
  accountFilter: string
): boolean {
  return (
    copyGroupsRequested ||
    isCopyGroupFilterValue(accountFilter) ||
    isCopyTradingAllFilterValue(accountFilter)
  )
}

export function resolveCopyGroupAccountIdsForFilter(
  accountFilter: string,
  copyGroups: readonly CopyTradingGroup[]
): string[] | null {
  const groupId = parseCopyGroupFilterValue(accountFilter)
  if (!groupId) return null
  return copyGroups.find((group) => group.id === groupId)?.accountIds ?? []
}

export function findCopyGroupByFilterValue(
  value: string | null | undefined,
  copyGroups: readonly CopyTradingGroup[]
): CopyTradingGroup | null {
  const groupId = parseCopyGroupFilterValue(value)
  if (!groupId) return null
  return copyGroups.find((group) => group.id === groupId) ?? null
}

export function findCopyGroupById(
  groupId: string | null | undefined,
  copyGroups: readonly CopyTradingGroup[]
): CopyTradingGroup | null {
  if (!groupId) return null
  return copyGroups.find((group) => group.id === groupId) ?? null
}

export function isValidAccountFilterValue(
  accountFilter: string,
  accountOptions: readonly { value: string }[],
  copyGroups: readonly CopyTradingGroup[]
): boolean {
  if (!accountFilter || accountFilter === "all") return true
  if (isCopyTradingAllFilterValue(accountFilter)) {
    return copyGroups.length > 0
  }
  if (isCopyGroupFilterValue(accountFilter)) {
    const groupId = parseCopyGroupFilterValue(accountFilter)
    return Boolean(groupId && copyGroups.some((group) => group.id === groupId))
  }
  return accountOptions.some((option) => option.value === accountFilter)
}

export function shouldDedupeCopyTradedMetricsForAccountFilter(
  accountFilter: string
): boolean {
  return (
    isCopyTradingAllFilterValue(accountFilter) ||
    isCopyGroupFilterValue(accountFilter)
  )
}
