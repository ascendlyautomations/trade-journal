import {
  normalizeTradingSessionLabel,
  tradingSessionFilterValue,
  type TradingSessionLabel,
} from "./tradingSession.ts"
import { tradeMatchesHoldDurationBucket } from "./tradesPageHoldDuration.ts"

export type TradesResultFilter = "all" | "wins" | "losses" | "breakeven"
export type TradesDirectionFilter = "any" | "long" | "short"
export type TradesVisibilityFilter = "any" | "public" | "private"
export type TradesSessionFilter =
  | "all"
  | "ny_am"
  | "ny_lunch"
  | "ny_pm"
  | "london"
  | "asia"
  | "after"

export type TradesPageAdvancedFilters = {
  sessionFilter: TradesSessionFilter
  symbolTicker: string
  setupStrategy: string
  holdDurationBucket: string
  directionFilter: TradesDirectionFilter
  visibilityFilter: TradesVisibilityFilter
  pictureOnly: boolean
}

export const DEFAULT_TRADES_PAGE_ADVANCED_FILTERS: TradesPageAdvancedFilters =
  {
    sessionFilter: "all",
    symbolTicker: "",
    setupStrategy: "",
    holdDurationBucket: "",
    directionFilter: "any",
    visibilityFilter: "any",
    pictureOnly: false,
  }

export const TRADES_SESSION_FILTER_OPTIONS: {
  value: TradesSessionFilter
  label: string
}[] = [
  { value: "all", label: "All" },
  { value: "ny_am", label: "NY AM" },
  { value: "ny_lunch", label: "NY Lunch" },
  { value: "ny_pm", label: "NY PM" },
  { value: "london", label: "London" },
  { value: "asia", label: "Asia" },
  { value: "after", label: "After" },
]

const SESSION_FILTER_TO_LABEL: Record<
  Exclude<TradesSessionFilter, "all">,
  TradingSessionLabel
> = {
  ny_am: "NY AM",
  ny_lunch: "NY Lunch",
  ny_pm: "NY PM",
  london: "London",
  asia: "Asia",
  after: "After",
}

function tradePnl(trade: { pnl?: unknown }): number {
  return Number(trade.pnl) || 0
}

function tradeIsPublic(trade: {
  is_public?: unknown
  public_description?: unknown
}): boolean {
  if (trade.is_public === true) return true
  const desc = trade.public_description
  return typeof desc === "string" && desc.trim().length > 0
}

function tradeHasScreenshot(trade: { image_url?: unknown }): boolean {
  const url = trade.image_url
  return typeof url === "string" && url.trim().length > 0
}

function tradeDirection(trade: { direction?: unknown }): string {
  return String(trade.direction ?? "")
    .trim()
    .toLowerCase()
}

/** Native `TradeRepository.matches` result filter semantics (pnl on trade row). */
export function tradeMatchesTradesResultFilter(
  trade: { pnl?: unknown },
  resultFilter: TradesResultFilter
): boolean {
  const pnl = tradePnl(trade)
  switch (resultFilter) {
    case "wins":
      return pnl > 0
    case "losses":
      return pnl < 0
    case "breakeven":
      return pnl === 0
    case "all":
    default:
      return true
  }
}

export function tradeMatchesTradesPageAdvancedFilters(
  trade: Record<string, unknown>,
  filters: TradesPageAdvancedFilters
): boolean {
  if (filters.sessionFilter !== "all") {
    const expected = SESSION_FILTER_TO_LABEL[filters.sessionFilter]
    const canonical = normalizeTradingSessionLabel(
      trade.session as string | null | undefined
    )
    if (canonical !== expected) return false
  }

  if (filters.directionFilter !== "any") {
    const dir = tradeDirection(trade)
    if (filters.directionFilter === "long" && dir !== "long") return false
    if (filters.directionFilter === "short" && dir !== "short") return false
  }

  switch (filters.visibilityFilter) {
    case "public":
      if (!tradeIsPublic(trade)) return false
      break
    case "private":
      if (tradeIsPublic(trade)) return false
      break
    default:
      break
  }

  if (filters.pictureOnly && !tradeHasScreenshot(trade)) return false

  const symbol = filters.symbolTicker.trim()
  if (symbol) {
    const ticker = String(trade.ticker ?? "").trim()
    if (ticker.localeCompare(symbol, undefined, { sensitivity: "accent" }) !== 0) {
      return false
    }
  }

  const setup = filters.setupStrategy.trim()
  if (setup) {
    const strategy = String(trade.strategy ?? "").trim()
    if (
      strategy.localeCompare(setup, undefined, { sensitivity: "accent" }) !== 0
    ) {
      return false
    }
  }

  if (
    !tradeMatchesHoldDurationBucket(trade, filters.holdDurationBucket || null)
  ) {
    return false
  }

  return true
}

/** Native `matchesSearch` over owner journal rows. */
export function tradeMatchesTradesPageSearch(
  trade: Record<string, unknown>,
  query: string,
  accountById?: Record<string, { name?: string | null }> | null
): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true

  const fields = [
    trade.ticker,
    trade.notes,
    trade.public_description,
    trade.strategy,
    trade.session,
  ]
  if (
    fields.some((field) =>
      String(field ?? "")
        .toLowerCase()
        .includes(needle)
    )
  ) {
    return true
  }

  const accountId = String(trade.account_id ?? "").trim()
  const accountName = accountById?.[accountId]?.name
  if (
    accountName &&
    String(accountName).toLowerCase().includes(needle)
  ) {
    return true
  }

  return false
}

export function advancedFiltersHaveActiveConstraints(
  filters: TradesPageAdvancedFilters
): boolean {
  return (
    filters.sessionFilter !== "all" ||
    filters.symbolTicker.trim() !== "" ||
    filters.setupStrategy.trim() !== "" ||
    filters.holdDurationBucket.trim() !== "" ||
    filters.directionFilter !== "any" ||
    filters.visibilityFilter !== "any" ||
    filters.pictureOnly
  )
}

export function sessionFilterChipTitle(filter: TradesSessionFilter): string {
  const option = TRADES_SESSION_FILTER_OPTIONS.find((o) => o.value === filter)
  return option?.label ?? filter
}

export function sessionFilterToTradingSessionValue(
  filter: TradesSessionFilter
): string | null {
  if (filter === "all") return null
  const label = SESSION_FILTER_TO_LABEL[filter]
  return tradingSessionFilterValue(label)
}