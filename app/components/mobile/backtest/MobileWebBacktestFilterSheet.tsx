"use client"

import CustomSelect from "@/app/components/CustomSelect"
import NativeDateInput from "@/app/components/ui/NativeDateInput"
import MobileWebBottomSheet from "@/app/components/mobile/MobileWebBottomSheet"
import { MOBILE_WEB_SECTION_LABEL } from "@/lib/mobileWebDesignStandards"
import {
  BACKTEST_LAB_FILTER_ALL,
  BACKTEST_LAB_NO_STRATEGY,
  normalizeBacktestLabFilterDate,
  type BacktestLabFilterState,
  type BacktestLabResultFilter,
  type BacktestLabStrategyGroup,
} from "@/lib/backtestLabFilters"
import {
  BACKTEST_LAB_DIALOG_SELECT_PROPS,
  BACKTEST_LAB_V2_DIALOG_DATE_CLASS,
} from "@/lib/backtestLabUiStyles"

const RESULT_OPTIONS: { label: string; value: BacktestLabResultFilter }[] = [
  { label: "All results", value: "all" },
  { label: "Wins only", value: "wins" },
  { label: "Losses only", value: "losses" },
]

const REVIEW_OPTIONS = [
  { label: "All review states", value: "all" as const },
  { label: "Reviewed", value: "reviewed" as const },
  { label: "Needs review", value: "needs_review" as const },
]

const DOCUMENTATION_OPTIONS = [
  { label: "All documentation", value: "all" as const },
  { label: "Incomplete only", value: "incomplete" as const },
]

type Props = {
  open: boolean
  onClose: () => void
  filters: BacktestLabFilterState
  onFiltersChange: (next: BacktestLabFilterState) => void
  strategyGroups: BacktestLabStrategyGroup[]
  tickerOptions: string[]
}

export default function MobileWebBacktestFilterSheet({
  open,
  onClose,
  filters,
  onFiltersChange,
  strategyGroups,
  tickerOptions,
}: Props) {
  const patch = (partial: Partial<BacktestLabFilterState>) => {
    const next = { ...filters, ...partial }
    if ("dateStart" in partial) {
      next.dateStart = normalizeBacktestLabFilterDate(partial.dateStart)
    }
    if ("dateEnd" in partial) {
      next.dateEnd = normalizeBacktestLabFilterDate(partial.dateEnd)
    }
    onFiltersChange(next)
  }

  const strategySelectOptions = [
    { label: "All strategies", value: BACKTEST_LAB_FILTER_ALL },
    { label: "No strategy label", value: BACKTEST_LAB_NO_STRATEGY },
    ...strategyGroups
      .filter((g) => g.key !== BACKTEST_LAB_NO_STRATEGY)
      .map((g) => ({ label: g.label, value: g.key })),
  ]

  return (
    <MobileWebBottomSheet
      open={open}
      onClose={onClose}
      title="Backtest filters"
      titleId="mobile-web-backtest-filter-title"
    >
      <div className="space-y-5">
        <section>
          <h3 className={`mb-2 ${MOBILE_WEB_SECTION_LABEL}`}>Strategy</h3>
          <CustomSelect
            {...BACKTEST_LAB_DIALOG_SELECT_PROPS}
            value={filters.strategy}
            onChange={(value) => patch({ strategy: value })}
            aria-label="Strategy"
            options={strategySelectOptions}
          />
        </section>
        <section>
          <h3 className={`mb-2 ${MOBILE_WEB_SECTION_LABEL}`}>Instrument</h3>
          <CustomSelect
            {...BACKTEST_LAB_DIALOG_SELECT_PROPS}
            value={filters.ticker}
            onChange={(value) => patch({ ticker: value })}
            aria-label="Instrument"
            options={[
              { label: "All instruments", value: BACKTEST_LAB_FILTER_ALL },
              ...tickerOptions.map((t) => ({ label: t, value: t })),
            ]}
          />
        </section>
        <section>
          <h3 className={`mb-2 ${MOBILE_WEB_SECTION_LABEL}`}>Result</h3>
          <CustomSelect
            {...BACKTEST_LAB_DIALOG_SELECT_PROPS}
            value={filters.result}
            onChange={(value) =>
              patch({ result: value as BacktestLabResultFilter })
            }
            aria-label="Trade result"
            options={RESULT_OPTIONS}
          />
        </section>
        <section>
          <h3 className={`mb-2 ${MOBILE_WEB_SECTION_LABEL}`}>Date range</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NativeDateInput
              value={normalizeBacktestLabFilterDate(filters.dateStart)}
              onChange={(e) => patch({ dateStart: e.target.value })}
              placeholder="From"
              aria-label="From date"
              className={BACKTEST_LAB_V2_DIALOG_DATE_CLASS}
            />
            <NativeDateInput
              value={normalizeBacktestLabFilterDate(filters.dateEnd)}
              onChange={(e) => patch({ dateEnd: e.target.value })}
              placeholder="To"
              aria-label="To date"
              className={BACKTEST_LAB_V2_DIALOG_DATE_CLASS}
            />
          </div>
        </section>
        <section>
          <h3 className={`mb-2 ${MOBILE_WEB_SECTION_LABEL}`}>Review</h3>
          <CustomSelect
            {...BACKTEST_LAB_DIALOG_SELECT_PROPS}
            value={filters.review}
            onChange={(value) =>
              patch({ review: value as typeof filters.review })
            }
            aria-label="Review state"
            options={REVIEW_OPTIONS}
          />
        </section>
        <section>
          <h3 className={`mb-2 ${MOBILE_WEB_SECTION_LABEL}`}>Documentation</h3>
          <CustomSelect
            {...BACKTEST_LAB_DIALOG_SELECT_PROPS}
            value={filters.documentation}
            onChange={(value) =>
              patch({ documentation: value as typeof filters.documentation })
            }
            aria-label="Documentation completeness"
            options={DOCUMENTATION_OPTIONS}
          />
        </section>
        <button
          type="button"
          className="text-sm font-medium text-[color:var(--tt-accent)]"
          onClick={() =>
            onFiltersChange({
              ...filters,
              ticker: BACKTEST_LAB_FILTER_ALL,
              strategy: BACKTEST_LAB_FILTER_ALL,
              dateStart: "",
              dateEnd: "",
              result: "all",
              review: "all",
              documentation: "all",
            })
          }
        >
          Reset filters
        </button>
      </div>
    </MobileWebBottomSheet>
  )
}