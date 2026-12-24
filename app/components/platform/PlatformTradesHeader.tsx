"use client"

import { useMemo, useState, type ComponentProps } from "react"
import NativeIosTradesHeader from "./native/NativeIosTradesHeader"
import NativeIosTradesFilterSheet from "./native/NativeIosTradesFilterSheet"
import MobileWebTradesActionBar from "@/app/components/mobile/trades/MobileWebTradesActionBar"
import MobileWebTradesFilterSheet from "@/app/components/mobile/trades/MobileWebTradesFilterSheet"
import MobileWebTradesSearchAndChips from "@/app/components/mobile/trades/MobileWebTradesSearchAndChips"
import { usePlatformPresentation } from "./usePlatformPresentation"
import { useMaxMdViewport } from "@/lib/useMaxMdViewport"
import { hapticLight } from "@/lib/nativeHaptics"
import { buildMobileWebTradesChips } from "@/lib/mobileWebTradesPresentation"

type NativeFilterSheetProps = Omit<
  ComponentProps<typeof NativeIosTradesFilterSheet>,
  "open" | "onClose"
>

type MobileFilterSheetProps = Omit<
  ComponentProps<typeof MobileWebTradesFilterSheet>,
  "open" | "onClose"
>

export type PlatformTradesHeaderProps = NativeFilterSheetProps &
  MobileFilterSheetProps & {
    /** Phone web search + filter chip badge. */
    searchQuery?: string
    onSearchQueryChange?: (value: string) => void
  }

/**
 * Trades compact chrome: native title + filter sheet, or phone web account toolbar + full filter sheet.
 */
export default function PlatformTradesHeader(props: PlatformTradesHeaderProps) {
  const { isNativeIos } = usePlatformPresentation()
  const phoneWeb = useMaxMdViewport() && !isNativeIos
  const [filterOpen, setFilterOpen] = useState(false)
  const {
    advancedFilters,
    onAdvancedFiltersChange,
    ...sharedSheetProps
  } = props

  const accountLabel = props.accounts.find(
    (account) => account.value === props.accountFilter
  )?.label

  const activeFilterCount = useMemo(
    () =>
      buildMobileWebTradesChips({
        search: props.searchQuery ?? "",
        accountFilter: props.accountFilter,
        accountLabel,
        accountTypeFilter: props.accountTypeFilter,
        timeframe: props.timeframe,
        selectedDate: props.selectedDate,
        customRangeStart: props.customRangeStart,
        customRangeEnd: props.customRangeEnd,
        resultFilter: props.resultFilter,
        showPublicOnly: props.showPublicOnly,
        sortBy: props.sortBy,
        advancedFilters: props.advancedFilters,
      }).filter((chip) => chip.id !== "account").length,
    [
      accountLabel,
      props.accountFilter,
      props.accountTypeFilter,
      props.advancedFilters,
      props.customRangeEnd,
      props.customRangeStart,
      props.resultFilter,
      props.selectedDate,
      props.showPublicOnly,
      props.sortBy,
      props.searchQuery,
      props.timeframe,
    ]
  )

  if (!isNativeIos && !phoneWeb) return null

  const openFilters = () => {
    hapticLight("filters")
    props.onAccountPickerOpen?.()
    setFilterOpen(true)
  }

  return (
  <>
      {isNativeIos ? (
        <NativeIosTradesHeader onOpenFilters={openFilters} />
      ) : (
        <div data-tt-mobile-trades-toolbar="" className="lg:hidden">
          <MobileWebTradesActionBar
            accounts={props.accounts}
            accountFilter={props.accountFilter}
            onAccountChange={props.onAccountChange}
            isPro={props.isPro}
            copyGroups={props.copyGroups}
            onAccountPickerOpen={props.onAccountPickerOpen}
            onOpenFilters={openFilters}
            activeFilterCount={activeFilterCount}
          />
          {props.onSearchQueryChange ? (
            <MobileWebTradesSearchAndChips
              accounts={props.accounts}
              accountFilter={props.accountFilter}
              onAccountChange={props.onAccountChange}
              accountTypeFilter={props.accountTypeFilter}
              onAccountTypeChange={props.onAccountTypeChange}
              timeframe={props.timeframe}
              onTimeframeChange={props.onTimeframeChange}
              customRangeStart={props.customRangeStart}
              customRangeEnd={props.customRangeEnd}
              selectedDate={props.selectedDate}
              onSelectedDateChange={props.onSelectedDateChange}
              resultFilter={props.resultFilter}
              onResultFilterChange={props.onResultFilterChange}
              searchQuery={props.searchQuery ?? ""}
              onSearchQueryChange={props.onSearchQueryChange}
              advancedFilters={advancedFilters}
              onAdvancedFiltersChange={onAdvancedFiltersChange}
              showPublicOnly={props.showPublicOnly}
              onTogglePublicOnly={props.onTogglePublicOnly}
              sortBy={props.sortBy}
              onSortByChange={props.onSortByChange}
            />
          ) : null}
        </div>
      )}
      {isNativeIos ? (
        <NativeIosTradesFilterSheet
          {...sharedSheetProps}
          open={filterOpen}
          onClose={() => setFilterOpen(false)}
        />
      ) : (
        <MobileWebTradesFilterSheet
          {...sharedSheetProps}
          advancedFilters={advancedFilters}
          onAdvancedFiltersChange={onAdvancedFiltersChange}
          open={filterOpen}
          onClose={() => setFilterOpen(false)}
        />
      )}
  </>
  )
}
