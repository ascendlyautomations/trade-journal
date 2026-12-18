"use client"

import { useMemo, useState, type ComponentProps } from "react"
import NativeIosTradesHeader from "./native/NativeIosTradesHeader"
import NativeIosTradesFilterSheet from "./native/NativeIosTradesFilterSheet"
import MobileWebTradesActionBar from "@/app/components/mobile/trades/MobileWebTradesActionBar"
import MobileWebTradesFilterSheet from "@/app/components/mobile/trades/MobileWebTradesFilterSheet"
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
    /** Drives filter button badge on phone web (not in native sheet). */
    searchQuery?: string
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
        <div data-tt-mobile-trades-toolbar="" className="md:hidden">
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
