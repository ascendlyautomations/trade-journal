import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import type { TradeAccountOption } from "@/app/components/TradeAccountPicker"

export type ScorecardScopeAccountFilterOption = {
  value: string
  label: string
  labelName?: string
  labelAccountNumberTail?: string | null
  labelSecondary?: string
  labelSuffix?: string
  readOnly?: boolean
}

/**
 * Filter-mode props for TradeAccountPicker on Scorecard & Rules.
 * TradeAccountPicker treats `onFilterChange != null` as filter mode; without it,
 * `accounts` must be a full TradeAccountOption[] (iterable).
 */
export function scorecardScopeAccountPickerProps(args: {
  accountFilter: string
  onAccountFilterChange: (value: string) => void
  filterOptions: ScorecardScopeAccountFilterOption[]
  copyGroups?: CopyTradingGroup[]
}) {
  return {
    accounts: [] as TradeAccountOption[],
    filterLayout: "v2" as const,
    filterValue: args.accountFilter,
    onFilterChange: args.onAccountFilterChange,
    filterOptions: args.filterOptions,
    filterPlaceholder: "All Accounts",
    copyGroups: args.copyGroups,
  }
}