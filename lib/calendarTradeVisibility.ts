import { tradeMatchesAccountFilter } from "./tradeAccountDisplay.ts"
import type { AccountRowForDisplay } from "./tradeAccountDisplay.ts"
import { isCopyTradingAllFilterValue } from "./tradeAccountSelection.ts"
import {
  copyTradeParticipatingAccountIds,
  type CopyTradeWireRow,
} from "./copyTradePresentation.ts"
import { isCopyTradedMode } from "./tradeMode.ts"

type CalendarTrade = {
  account_id?: string | null
  mode?: string | null
  account_type?: string | null
}

/** Same account and mode checks the calendar grid uses for filteredTrades. */
function tradeMatchesCopyTradingAllScope(
  trade: CalendarTrade & CopyTradeWireRow,
  linkedAccountIds: readonly string[]
): boolean {
  if (linkedAccountIds.length === 0) return false
  const rowId = String(trade.account_id ?? "").trim()
  if (rowId && linkedAccountIds.includes(rowId)) return true
  if (!isCopyTradedMode(trade)) return false
  const participating = copyTradeParticipatingAccountIds(trade)
  return participating.some((id) => linkedAccountIds.includes(id))
}

export function tradeVisibleInCalendarFilters(
  trade: CalendarTrade,
  input: {
    accountFilter: string
    accountRow?: AccountRowForDisplay | null
    selectedMode: string
    copyGroupAccountIds?: readonly string[] | null
    copyTradingAllAccountIds?: readonly string[] | null
  }
): boolean {
  if (input.accountFilter !== "all") {
    if (isCopyTradingAllFilterValue(input.accountFilter)) {
      const ids = input.copyTradingAllAccountIds ?? []
      if (
        !tradeMatchesCopyTradingAllScope(
          trade as CalendarTrade & CopyTradeWireRow,
          ids
        )
      ) {
        return false
      }
    } else if (
      !tradeMatchesAccountFilter(trade, input.accountFilter, input.accountRow, {
        copyGroupAccountIds: input.copyGroupAccountIds ?? undefined,
      })
    ) {
      return false
    }
  }
  if (input.selectedMode === "all") return true
  const mode = input.selectedMode.toLowerCase()
  return (
    trade.mode?.toLowerCase() === mode ||
    trade.account_type?.toLowerCase() === mode
  )
}
