import type { AiPortfolioScope } from "@/lib/server/ai/aiConversationTypes"
import {
  isCopyGroupFilterValue,
  parseCopyGroupFilterValue,
} from "@/lib/tradeAccountSelection"
import type { PsychologyAnalyticsScopePrefs } from "./psychologyAnalyticsScopePrefs"

const COPY_TRADING_ALL = "copy-trading-all"

function utcDay(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function endOfMonthUtc(year: number, monthIndex: number): string {
  const d = new Date(Date.UTC(year, monthIndex + 1, 0))
  return utcDay(d)
}

function presetFromTimeFilter(prefs: PsychologyAnalyticsScopePrefs): {
  preset: AiPortfolioScope["preset"]
  startDate?: string
  endDate?: string
} {
  const tf = prefs.timeFilter?.trim() || "30d"
  const now = new Date()
  const end = utcDay(now)
  if (tf === "all") return { preset: "all_time" }
  if (tf === "7d" || tf === "weekly") return { preset: "last_7" }
  if (tf === "30d") return { preset: "last_30" }
  if (tf === "90d") return { preset: "last_90" }
  if (tf === "daily") {
    const day = prefs.selectedDate?.trim() || end
    return { preset: "custom", startDate: day, endDate: day }
  }
  if (tf === "monthly") {
    const y = now.getUTCFullYear()
    const m = now.getUTCMonth()
    const start = utcDay(new Date(Date.UTC(y, m, 1)))
    const monthEnd = endOfMonthUtc(y, m)
    return { preset: "custom", startDate: start, endDate: monthEnd }
  }
  if (tf === "custom" && prefs.customRangeStart && prefs.customRangeEnd) {
    return {
      preset: "custom",
      startDate: prefs.customRangeStart,
      endDate: prefs.customRangeEnd,
    }
  }
  if (tf === "1y") {
    const start = new Date(now)
    start.setUTCDate(start.getUTCDate() - 365)
    return { preset: "custom", startDate: utcDay(start), endDate: end }
  }
  if (tf === "yearly" || tf === "ytd") {
    const start = new Date(Date.UTC(now.getUTCFullYear(), 0, 1))
    return { preset: "custom", startDate: utcDay(start), endDate: end }
  }
  return { preset: "last_30" }
}

export type PsychologyPortfolioScopeOptions = {
  scopeLabel?: string | null
  copyGroupAccountIds?: string[]
  copyTradingAllAccountIds?: string[]
}

function accountIdsFromFilter(
  accountFilter: string,
  options?: PsychologyPortfolioScopeOptions
): string[] | "all" | undefined {
  const key = accountFilter?.trim() || "all"
  if (key === "all") return "all"
  if (key === COPY_TRADING_ALL) {
    const ids = options?.copyTradingAllAccountIds?.filter(Boolean) ?? []
    return ids.length > 0 ? ids : undefined
  }
  if (isCopyGroupFilterValue(key)) {
    const groupId = parseCopyGroupFilterValue(key)
    if (!groupId) return undefined
    const ids = options?.copyGroupAccountIds?.filter(Boolean) ?? []
    return ids.length > 0 ? ids : undefined
  }
  if (/^[0-9a-f-]{36}$/i.test(key)) return [key]
  return undefined
}

/** Maps psychology analytics filter prefs to server `AiPortfolioScope`. */
export function psychologyPrefsToPortfolioScope(
  prefs: PsychologyAnalyticsScopePrefs,
  options?: PsychologyPortfolioScopeOptions
): AiPortfolioScope | null {
  const range = presetFromTimeFilter(prefs)
  const accountIds = accountIdsFromFilter(prefs.accountFilter, options)
  if (accountIds === undefined) {
    return null
  }
  const mode = prefs.accountTypeFilter?.trim() || "all"
  const accountMode = mode === "all" ? null : mode

  return {
    preset: range.preset,
    accountIds,
    startDate: range.startDate ?? null,
    endDate: range.endDate ?? null,
    accountMode,
    showPublicOnly: prefs.showPublicOnly === true,
    dedupeCopyMetrics:
      Array.isArray(accountIds) && accountIds.length > 1 ? true : undefined,
    scopeLabel: options?.scopeLabel ?? null,
    accountFilterKey: prefs.accountFilter?.trim() || "all",
    scopeLocked: false,
  }
}