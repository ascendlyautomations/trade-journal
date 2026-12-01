"use client"

import { TRADES_HOLD_DURATION_LABELS } from "@/lib/tradesPageHoldDuration"
import {
  TRADES_SESSION_FILTER_OPTIONS,
  type TradesDirectionFilter,
  type TradesPageAdvancedFilters,
  type TradesSessionFilter,
  type TradesVisibilityFilter,
} from "@/lib/tradesPageFilters"
import { TRADES_SORT_OPTIONS, type TradesSortKey } from "@/lib/tradesSort"
import type { TradesResultFilter } from "@/lib/tradesPageFilters"

type TradesAdvancedFilterFieldsProps = {
  sortBy: TradesSortKey
  onSortByChange: (value: TradesSortKey) => void
  resultFilter: TradesResultFilter
  onResultFilterChange: (value: TradesResultFilter) => void
  advanced: TradesPageAdvancedFilters
  onAdvancedChange: (next: TradesPageAdvancedFilters) => void
}

const DIRECTION_OPTIONS: { value: TradesDirectionFilter; label: string }[] = [
  { value: "any", label: "All" },
  { value: "long", label: "Long" },
  { value: "short", label: "Short" },
]

const VISIBILITY_OPTIONS: { value: TradesVisibilityFilter; label: string }[] = [
  { value: "any", label: "Any" },
  { value: "public", label: "Public" },
  { value: "private", label: "Private" },
]

const RESULT_OPTIONS: { value: TradesResultFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "wins", label: "Winners" },
  { value: "losses", label: "Losers" },
  { value: "breakeven", label: "Breakeven" },
]

function sectionTitle(title: string) {
  return (
    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[color:var(--tt-text-tertiary,#9ca8b7)]">
      {title}
    </h3>
  )
}

function segmented<T extends string>(options: { value: T; label: string }[], value: T, onChange: (v: T) => void) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          data-active={value === option.value ? "true" : "false"}
          className="tt-v2-filter-segment"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export default function TradesAdvancedFilterFields({
  sortBy,
  onSortByChange,
  resultFilter,
  onResultFilterChange,
  advanced,
  onAdvancedChange,
}: TradesAdvancedFilterFieldsProps) {
  const patch = (partial: Partial<TradesPageAdvancedFilters>) =>
    onAdvancedChange({ ...advanced, ...partial })

  return (
    <div className="space-y-5">
      <section>
        {sectionTitle("Sort by")}
        <select
          value={sortBy}
          onChange={(e) => onSortByChange(e.target.value as TradesSortKey)}
          className="tt-v2-input h-10 w-full rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] px-3 text-sm text-[color:var(--tt-text)]"
        >
          {TRADES_SORT_OPTIONS.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          {sectionTitle("Session")}
          <select
            value={advanced.sessionFilter}
            onChange={(e) =>
              patch({ sessionFilter: e.target.value as TradesSessionFilter })
            }
            className="tt-v2-input h-10 w-full rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] px-3 text-sm"
          >
            {TRADES_SESSION_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          {sectionTitle("Hold duration")}
          <select
            value={advanced.holdDurationBucket || "all"}
            onChange={(e) =>
              patch({
                holdDurationBucket:
                  e.target.value === "all" ? "" : e.target.value,
              })
            }
            className="tt-v2-input h-10 w-full rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] px-3 text-sm"
          >
            <option value="all">All</option>
            {TRADES_HOLD_DURATION_LABELS.map((label) => (
              <option key={label} value={label}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          {sectionTitle("Symbol")}
          <input
            type="text"
            value={advanced.symbolTicker}
            onChange={(e) =>
              patch({ symbolTicker: e.target.value.toUpperCase() })
            }
            placeholder="Ticker"
            autoCapitalize="characters"
            className="tt-v2-input h-10 w-full rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] px-3 text-sm uppercase"
          />
        </div>
        <div>
          {sectionTitle("Setup")}
          <input
            type="text"
            value={advanced.setupStrategy}
            onChange={(e) => patch({ setupStrategy: e.target.value })}
            placeholder="Strategy name"
            className="tt-v2-input h-10 w-full rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] px-3 text-sm"
          />
        </div>
      </section>

      <section>
        {sectionTitle("Result")}
        {segmented(RESULT_OPTIONS, resultFilter, onResultFilterChange)}
      </section>

      <section>
        {sectionTitle("Direction")}
        {segmented(DIRECTION_OPTIONS, advanced.directionFilter, (v) =>
          patch({ directionFilter: v })
        )}
      </section>

      <section>
        {sectionTitle("Visibility")}
        {segmented(VISIBILITY_OPTIONS, advanced.visibilityFilter, (v) =>
          patch({ visibilityFilter: v })
        )}
      </section>

      <section>
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 py-2.5">
          <span className="text-sm text-[color:var(--tt-text)]">
            Trades with pictures
          </span>
          <input
            type="checkbox"
            checked={advanced.pictureOnly}
            onChange={(e) => patch({ pictureOnly: e.target.checked })}
            className="h-4 w-4 accent-[color:var(--tt-accent,#4ec4e0)]"
          />
        </label>
      </section>
    </div>
  )
}