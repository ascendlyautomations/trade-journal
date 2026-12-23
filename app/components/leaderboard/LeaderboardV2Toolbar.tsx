"use client"

import type { ReactNode } from "react"
import CustomSelect from "@/app/components/CustomSelect"
import NativeDateInput from "@/app/components/ui/NativeDateInput"
import type { LeaderboardAccountTypeFilter } from "@/lib/leaderboardChart"
import {
  leaderboardTimeframeSelectValue,
  type LeaderboardBootstrapAudience,
  type LeaderboardBootstrapCategory,
  type LeaderboardPageTimeframe,
} from "@/lib/leaderboardBootstrap"
import {
  LEADERBOARD_ACCOUNT_FILTER_OPTIONS,
  LEADERBOARD_AUDIENCE_SELECT_OPTIONS,
  LEADERBOARD_METRIC_SELECT_OPTIONS,
  LEADERBOARD_TIMEFRAME_SELECT_OPTIONS,
  leaderboardCategoryFromSelect,
  leaderboardAudienceFromSelect,
  onLeaderboardTimeframeSelect,
} from "@/app/components/leaderboard/leaderboardFilterOptions"

type LeaderboardV2ToolbarProps = {
  pageTimeframe: LeaderboardPageTimeframe
  onPageTimeframeChange: (value: LeaderboardPageTimeframe) => void
  category: LeaderboardBootstrapCategory
  onCategoryChange: (value: LeaderboardBootstrapCategory) => void
  audience: LeaderboardBootstrapAudience
  onAudienceChange: (value: LeaderboardBootstrapAudience) => void
  accountTypeFilter: LeaderboardAccountTypeFilter
  onAccountTypeFilterChange: (value: LeaderboardAccountTypeFilter) => void
  usesRpcRankings: boolean
  customRangeStart: string
  customRangeEnd: string
  onCustomRangeStartChange: (value: string) => void
  onCustomRangeEndChange: (value: string) => void
}

const SELECT_WRAP = "h-full w-full min-h-0"
const TRIGGER =
  "tt-trades-v2-toolbar-select tt-mobile-web-hit-y h-full w-full min-h-0"
const PORTAL_MENU_CLASS =
  "tt-trades-v2-portaled-menu fixed z-[10070] max-h-60 overflow-x-hidden overflow-y-auto rounded-lg shadow-lg"

function LeaderboardFilterField({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor?: string
  children: ReactNode
}) {
  return (
    <div className="tt-leaderboard-v2-filter-field">
      {htmlFor ? (
        <label className="tt-leaderboard-v2-filter-label" htmlFor={htmlFor}>
          {label}
        </label>
      ) : (
        <span className="tt-leaderboard-v2-filter-label">{label}</span>
      )}
      {children}
    </div>
  )
}

export default function LeaderboardV2Toolbar({
  pageTimeframe,
  onPageTimeframeChange,
  category,
  onCategoryChange,
  audience,
  onAudienceChange,
  accountTypeFilter,
  onAccountTypeFilterChange,
  usesRpcRankings,
  customRangeStart,
  customRangeEnd,
  onCustomRangeStartChange,
  onCustomRangeEndChange,
}: LeaderboardV2ToolbarProps) {
  const selectedTimeframe = leaderboardTimeframeSelectValue(pageTimeframe)
  const showCustomRange =
    pageTimeframe.kind === "legacy" && pageTimeframe.value === "Custom"

  return (
    <div className="tt-leaderboard-v2-toolbar">
      <div className="tt-leaderboard-v2-filter-bar-root">
        <div className="tt-trades-v2-filter-bar tt-leaderboard-v2-filter-bar-card">
          <div
            className="tt-leaderboard-v2-filter-bar-controls relative z-50 w-full max-w-full overflow-visible px-2 py-3"
            style={{ ["--tt-control-height" as string]: "34px" }}
            role="toolbar"
            aria-label="Leaderboard filters"
          >
            <div className="tt-leaderboard-v2-filter-bar">
              <LeaderboardFilterField
                label="Timeframe"
                htmlFor="leaderboard-filter-timeframe"
              >
                <CustomSelect
                  id="leaderboard-filter-timeframe"
                  value={selectedTimeframe}
                  onChange={(val) =>
                    onPageTimeframeChange(onLeaderboardTimeframeSelect(val))
                  }
                  className={SELECT_WRAP}
                  triggerClassName={TRIGGER}
                  menuClassName={PORTAL_MENU_CLASS}
                  options={LEADERBOARD_TIMEFRAME_SELECT_OPTIONS}
                  aria-label="Timeframe"
                />
              </LeaderboardFilterField>

              <LeaderboardFilterField label="Metric" htmlFor="leaderboard-filter-metric">
                <CustomSelect
                  id="leaderboard-filter-metric"
                  value={category}
                  onChange={(val) =>
                    onCategoryChange(leaderboardCategoryFromSelect(val))
                  }
                  disabled={!usesRpcRankings}
                  className={SELECT_WRAP}
                  triggerClassName={TRIGGER}
                  menuClassName={PORTAL_MENU_CLASS}
                  options={LEADERBOARD_METRIC_SELECT_OPTIONS}
                  aria-label="Metric"
                />
              </LeaderboardFilterField>

              <LeaderboardFilterField
                label="Accounts"
                htmlFor="leaderboard-filter-accounts"
              >
                <CustomSelect
                  id="leaderboard-filter-accounts"
                  value={accountTypeFilter}
                  onChange={(val) =>
                    onAccountTypeFilterChange(val as LeaderboardAccountTypeFilter)
                  }
                  className={SELECT_WRAP}
                  triggerClassName={TRIGGER}
                  menuClassName={PORTAL_MENU_CLASS}
                  options={LEADERBOARD_ACCOUNT_FILTER_OPTIONS.map((option) => ({
                    label: option.label,
                    value: option.value,
                  }))}
                  aria-label="Accounts"
                />
              </LeaderboardFilterField>

              <LeaderboardFilterField
                label="Audience"
                htmlFor="leaderboard-filter-audience"
              >
                <CustomSelect
                  id="leaderboard-filter-audience"
                  value={audience}
                  onChange={(val) =>
                    onAudienceChange(leaderboardAudienceFromSelect(val))
                  }
                  disabled={!usesRpcRankings}
                  className={SELECT_WRAP}
                  triggerClassName={TRIGGER}
                  menuClassName={PORTAL_MENU_CLASS}
                  options={LEADERBOARD_AUDIENCE_SELECT_OPTIONS}
                  aria-label="Audience"
                />
              </LeaderboardFilterField>
            </div>
          </div>

          {showCustomRange ? (
            <div className="tt-leaderboard-v2-custom-range">
              <label className="tt-leaderboard-v2-filter-field">
                <span className="tt-leaderboard-v2-filter-label">Start date</span>
                <NativeDateInput
                  value={customRangeStart}
                  onChange={(e) => onCustomRangeStartChange(e.target.value)}
                  className={TRIGGER}
                  aria-label="Start date"
                />
              </label>
              <label className="tt-leaderboard-v2-filter-field">
                <span className="tt-leaderboard-v2-filter-label">End date</span>
                <NativeDateInput
                  value={customRangeEnd}
                  onChange={(e) => onCustomRangeEndChange(e.target.value)}
                  className={TRIGGER}
                  aria-label="End date"
                />
              </label>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}