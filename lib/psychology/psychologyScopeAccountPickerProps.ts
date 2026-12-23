import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import type { TradeAccountOption } from "@/app/components/TradeAccountPicker"

export type PsychologyScopeAccountFilterOption = {
  value: string
  label: string
  labelName?: string
  labelAccountNumberTail?: string | null
  labelSecondary?: string
  labelSuffix?: string
  readOnly?: boolean
}

/**
 * Filter-mode props for TradeAccountPicker on Psychology Analytics.
 * TradeAccountPicker treats `onFilterChange != null` as filter mode.
 */
export function psychologyScopeAccountPickerProps(args: {
  accountFilter: string
  onAccountFilterChange: (value: string) => void
  filterOptions: PsychologyScopeAccountFilterOption[]
  copyGroups?: CopyTradingGroup[]
  isPro?: boolean
  onPickerOpen?: () => void
}) {
  return {
    accounts: [] as TradeAccountOption[],
    filterLayout: "v2" as const,
    filterValue: args.accountFilter,
    onFilterChange: args.onAccountFilterChange,
    filterOptions: args.filterOptions,
    filterPlaceholder: "All Accounts",
    copyGroups: args.copyGroups,
    isPro: args.isPro,
    onPickerOpen: args.onPickerOpen,
  }
}