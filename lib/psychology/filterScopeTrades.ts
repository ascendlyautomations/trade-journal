import {
  tradeMatchesDashboardSelectedDate,
  tradeMatchesDashboardTimeFilter,
  type DashboardTradeDateFields,
} from "@/lib/dashboardTradeDate"
import { tradeMatchesAccountFilter } from "@/lib/tradeAccountDisplay"
import type { AccountRowForDisplay } from "@/lib/tradeAccountDisplay"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import { resolveCopyGroupAccountIdsForFilter } from "@/lib/tradeAccountSelection"

type TradeRow = DashboardTradeDateFields &
  Record<string, unknown> & {
    account_id?: string | null
    mode?: string | null
    account_type?: string | null
    is_public?: boolean | null
    public_description?: string | null
  }

export type PsychologyScopeFilterInput = {
  accountFilter: string
  accountTypeFilter: string
  timeFilter: string
  selectedDate?: string
  customRangeStart?: string
  customRangeEnd?: string
  showPublicOnly: boolean
  accountById: Record<string, AccountRowForDisplay | undefined>
  copyGroups?: readonly CopyTradingGroup[]
}

function tradeIsPublic(t: TradeRow) {
  if (t?.is_public === true) return true
  const desc = t?.public_description
  return typeof desc === "string" && desc.trim().length > 0
}

export function filterTradesForPsychologyScope(
  trades: readonly TradeRow[],
  filters: PsychologyScopeFilterInput
): TradeRow[] {
  const now = new Date()
  const copyGroupAccountIds = resolveCopyGroupAccountIdsForFilter(
    filters.accountFilter,
    filters.copyGroups ?? []
  )

  const withoutPublic = trades.filter((trade) => {
    if (
      filters.selectedDate &&
      !tradeMatchesDashboardSelectedDate(trade, filters.selectedDate)
    ) {
      return false
    }
    if (
      !tradeMatchesDashboardTimeFilter(
        trade,
        filters.timeFilter,
        now,
        filters.customRangeStart ?? "",
        filters.customRangeEnd ?? ""
      )
    ) {
      return false
    }
    if (
      !tradeMatchesAccountFilter(
        trade,
        filters.accountFilter,
        filters.accountById[String(trade.account_id ?? "").trim()],
        { copyGroupAccountIds: copyGroupAccountIds ?? undefined }
      )
    ) {
      return false
    }
    const tradeAcct = String(trade.mode ?? trade.account_type ?? "")
      .toLowerCase()
      .trim()
    const selectedAcct = filters.accountTypeFilter.toLowerCase().trim()
    if (filters.accountTypeFilter !== "all" && tradeAcct !== selectedAcct) {
      return false
    }
    return true
  })

  if (!filters.showPublicOnly) return withoutPublic
  return withoutPublic.filter(tradeIsPublic)
}