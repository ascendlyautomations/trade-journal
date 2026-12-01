"use client"

import CustomSelect from "@/app/components/CustomSelect"
import NativeDateInput from "@/app/components/ui/NativeDateInput"
import type { LeaderboardAccountTypeFilter } from "@/lib/leaderboardChart"
import {
  LEADERBOARD_AUDIENCE_OPTIONS,
  LEADERBOARD_BOOTSTRAP_TIMEFRAME_OPTIONS,
  LEADERBOARD_CATEGORY_OPTIONS,
  leaderboardTimeframeSelectValue,
  type LeaderboardBootstrapAudience,
  type LeaderboardBootstrapCategory,
  type LeaderboardPageTimeframe,
} from "@/lib/leaderboardBootstrap"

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

const ACCOUNT_OPTIONS = [
  { label: "All Accounts", value: "all" },
  { label: "Live", value: "live" },
  { label: "Funded", value: "funded" },
  { label: "Eval", value: "eval" },
] as const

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

  return (
    <div className="tt-leaderboard-v2-toolbar">
      <div
        className="tt-leaderboard-v2-timeframe-row"
        role="group"
        aria-label="Timeframe"
      >
        {LEADERBOARD_BOOTSTRAP_TIMEFRAME_OPTIONS.map((option) => {
          const value = leaderboardTimeframeSelectValue(option.timeframe)
          const active = selectedTimeframe === value
          return (
            <button
              key={value}
              type="button"
              className={`tt-leaderboard-v2-chip${active ? " tt-leaderboard-v2-chip--active" : ""}`}
              onClick={() => onPageTimeframeChange(option.timeframe)}
            >
              {option.label}
            </button>
          )
        })}
      </div>

      <div className="tt-leaderboard-v2-select-row">
        <CustomSelect
          value={category}
          onChange={(val) => onCategoryChange(val as LeaderboardBootstrapCategory)}
          disabled={!usesRpcRankings}
          className="w-full min-w-0"
          triggerClassName="tt-leaderboard-v2-select-trigger"
          options={LEADERBOARD_CATEGORY_OPTIONS.map((option) => ({
            label: option.label,
            value: option.value,
          }))}
        />
        <CustomSelect
          value={accountTypeFilter}
          onChange={(val) =>
            onAccountTypeFilterChange(val as LeaderboardAccountTypeFilter)
          }
          className="w-full min-w-0"
          triggerClassName="tt-leaderboard-v2-select-trigger"
          options={ACCOUNT_OPTIONS.map((option) => ({
            label: option.label,
            value: option.value,
          }))}
        />
      </div>

      <div
        className="tt-leaderboard-v2-audience-row"
        role="group"
        aria-label="Audience"
      >
        {LEADERBOARD_AUDIENCE_OPTIONS.map((option) => {
          const selected = audience === option.value
          return (
            <button
              key={option.value}
              type="button"
              disabled={!usesRpcRankings}
              data-selected={selected ? "true" : "false"}
              onClick={() => onAudienceChange(option.value)}
              className="tt-leaderboard-v2-audience-pill"
            >
              {option.label}
            </button>
          )
        })}
      </div>

      {pageTimeframe.kind === "legacy" && pageTimeframe.value === "Custom" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex min-w-0 flex-col gap-1">
            <span className="tt-leaderboard-v2-section-sub">Start date</span>
            <NativeDateInput
              value={customRangeStart}
              onChange={(e) => onCustomRangeStartChange(e.target.value)}
              className="tt-leaderboard-v2-select-trigger"
              aria-label="Start date"
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="tt-leaderboard-v2-section-sub">End date</span>
            <NativeDateInput
              value={customRangeEnd}
              onChange={(e) => onCustomRangeEndChange(e.target.value)}
              className="tt-leaderboard-v2-select-trigger"
              aria-label="End date"
            />
          </label>
        </div>
      ) : null}
    </div>
  )
}