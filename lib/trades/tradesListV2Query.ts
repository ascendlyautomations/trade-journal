import type { TradesSortKey } from "../tradesSort.ts"
import type {
  TradesPageAdvancedFilters,
  TradesResultFilter,
} from "../tradesPageFilters.ts"

export function tradesListV2AdvancedFiltersKey(
  advancedFilters: TradesPageAdvancedFilters
): string {
  return JSON.stringify({
    pictureOnly: advancedFilters.pictureOnly,
    holdDurationBucket: advancedFilters.holdDurationBucket.trim(),
    symbolTicker: advancedFilters.symbolTicker.trim(),
    setupStrategy: advancedFilters.setupStrategy.trim(),
    sessionFilter: advancedFilters.sessionFilter,
    visibilityFilter: advancedFilters.visibilityFilter,
    directionFilter: advancedFilters.directionFilter,
  })
}
const SESSION_RPC: Record<string, string> = {
  all: "all",
  ny_am: "ny am",
  ny_lunch: "ny lunch",
  ny_pm: "ny pm",
  london: "london",
  asia: "asia",
  after: "after",
}

export function tradesListV2SortParam(sortBy: TradesSortKey): string {
  switch (sortBy) {
    case "oldest":
      return "oldest"
    case "pnl_high":
    case "best_win":
      return "highest_pnl"
    case "pnl_low":
    case "worst_loss":
      return "lowest_pnl"
    case "rr_high":
      return "highest_rr"
    case "rr_low":
      return "lowest_rr"
    case "newest":
    default:
      return "newest"
  }
}

export function tradesListV2ResultParam(result: TradesResultFilter): string {
  switch (result) {
    case "wins":
      return "wins"
    case "losses":
      return "losses"
    case "breakeven":
      return "breakeven"
    default:
      return "any"
  }
}

export function tradesListV2CreatedBounds(input: {
  timeframe: string
  customRangeStart: string
  customRangeEnd: string
  now?: Date
}): { from: string | null; to: string | null } {
  const now = input.now ?? new Date()
  if (input.timeframe === "all") return { from: null, to: null }
  if (input.timeframe === "custom") {
    if (!input.customRangeStart.trim() || !input.customRangeEnd.trim()) {
      return { from: null, to: null }
    }
    return {
      from: new Date(`${input.customRangeStart}T00:00:00.000Z`).toISOString(),
      to: new Date(`${input.customRangeEnd}T23:59:59.999Z`).toISOString(),
    }
  }
  const start = new Date(now)
  if (input.timeframe === "7d") start.setDate(now.getDate() - 7)
  else if (input.timeframe === "30d") start.setDate(now.getDate() - 30)
  else if (input.timeframe === "90d") start.setDate(now.getDate() - 90)
  else if (input.timeframe === "1y") start.setDate(now.getDate() - 365)
  else return { from: null, to: null }
  return { from: start.toISOString(), to: null }
}

export function buildTradesListV2RpcArgs(input: {
  limit: number
  cursor: string | null
  accountFilter: string
  accountTypeFilter: string
  showPublicOnly: boolean
  timeframe: string
  customRangeStart: string
  customRangeEnd: string
  selectedDate?: string
  resultFilter: TradesResultFilter
  sortBy: TradesSortKey
  searchQuery: string
  advancedFilters: TradesPageAdvancedFilters
}): Record<string, unknown> {
  const selected = input.selectedDate?.trim() ?? ""
  const bounds = selected
    ? {
        from: new Date(`${selected}T00:00:00.000Z`).toISOString(),
        to: new Date(`${selected}T23:59:59.999Z`).toISOString(),
      }
    : tradesListV2CreatedBounds({
        timeframe: input.timeframe,
        customRangeStart: input.customRangeStart,
        customRangeEnd: input.customRangeEnd,
      })

  let search = input.searchQuery.trim()
  if (!search && input.advancedFilters.symbolTicker.trim()) {
    search = input.advancedFilters.symbolTicker.trim()
  } else if (!search && input.advancedFilters.setupStrategy.trim()) {
    search = input.advancedFilters.setupStrategy.trim()
  }

  const sessionKey = input.advancedFilters.sessionFilter
  const session =
    sessionKey === "all"
      ? "all"
      : SESSION_RPC[sessionKey] ?? "all"

  const accountMode =
    input.accountTypeFilter === "all"
      ? "all"
      : input.accountTypeFilter.toLowerCase()

  const visibility = input.showPublicOnly
    ? "public"
    : input.advancedFilters.visibilityFilter === "any"
      ? "any"
      : input.advancedFilters.visibilityFilter

  const direction =
    input.advancedFilters.directionFilter === "any"
      ? "any"
      : input.advancedFilters.directionFilter

  const accountId =
    input.accountFilter !== "all" &&
    !input.accountFilter.startsWith("copy") &&
    input.accountFilter !== "copy_all"
      ? input.accountFilter
      : undefined

  return {
    p_limit: input.limit,
    p_cursor: input.cursor,
    p_account_id: accountId,
    p_search: search || null,
    p_sort: tradesListV2SortParam(input.sortBy),
    p_created_from: bounds.from,
    p_created_to: bounds.to,
    p_result: tradesListV2ResultParam(input.resultFilter),
    p_direction: direction,
    p_visibility: visibility,
    p_account_mode: accountMode,
    p_session: session,
  }
}

export function tradesListV2QueryCacheKey(
  userId: string,
  args: Record<string, unknown>
): string {
  return `${userId}|${JSON.stringify(args)}`
}