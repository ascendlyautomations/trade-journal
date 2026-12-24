"use client"

export type BacktestLabTab = "overview" | "strategies" | "calendar" | "trades"

const TAB_ORDER: BacktestLabTab[] = [
  "overview",
  "strategies",
  "calendar",
  "trades",
]

const TAB_LABELS: Record<BacktestLabTab, string> = {
  overview: "Overview",
  strategies: "Strategies",
  calendar: "Calendar",
  trades: "Trades & Review",
}

const TAB_LABELS_SHORT: Record<BacktestLabTab, string> = {
  overview: "Overview",
  strategies: "Strategies",
  calendar: "Calendar",
  trades: "Trades",
}

type BacktestLabTabsProps = {
  value: BacktestLabTab
  onChange: (tab: BacktestLabTab) => void
  needsReviewCount?: number
}

export default function BacktestLabTabs({
  value,
  onChange,
  needsReviewCount = 0,
}: BacktestLabTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Backtest Lab sections"
      className="tt-backtest-v2-segmented mb-0"
    >
      {TAB_ORDER.map((tab) => {
        const selected = value === tab
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab)}
            className="tt-backtest-v2-segment inline-flex items-center justify-center gap-1"
          >
            <span className="hidden truncate md:inline">{TAB_LABELS[tab]}</span>
            <span className="truncate md:hidden">{TAB_LABELS_SHORT[tab]}</span>
            {tab === "trades" && needsReviewCount > 0 ? (
              <span className="tt-backtest-v2-segment-badge">
                {needsReviewCount > 99 ? "99+" : needsReviewCount}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

export function backtestLabTabPanelId(tab: BacktestLabTab): string {
  return `backtest-lab-panel-${tab}`
}
