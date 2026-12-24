"use client"

import DashboardEquityCurve, {
  type DashboardEquityCurveProps,
} from "@/app/components/dashboard/DashboardEquityCurve"

type BacktestLabEquityCurveProps = Omit<
  DashboardEquityCurveProps,
  "variant" | "timeframeLabel" | "drawdownLimitLineY" | "equityCurveUsesAccountBalance" | "showPersonalDrawdownFloor"
> & {
  onLogTrade: () => void
  /** V2 overview: bounded plot host supplies the card chrome. */
  embedInV2Plot?: boolean
}

export default function BacktestLabEquityCurve({
  data,
  totalTrades = 0,
  onLogTrade,
  embedInV2Plot = false,
  ...chartProps
}: BacktestLabEquityCurveProps) {
  const showEmpty = data.length === 0 || totalTrades === 0

  if (showEmpty) {
    const emptyBody = (
      <div className="tt-backtest-v2-empty-block">
        <p className="tt-backtest-v2-lede max-w-md text-sm">
          Log backtest trades to chart cumulative P&amp;L for your current
          filters. Backtest data stays separate from live dashboard history.
        </p>
        <button type="button" onClick={onLogTrade} className="tt-backtest-v2-btn-primary mt-3">
          Log Backtest Trade
        </button>
      </div>
    )
    if (embedInV2Plot) return emptyBody
    return (
      <div className="tt-backtest-v2-card mb-0 p-3 md:p-4">
        <h2 className="tt-backtest-v2-section-title mb-2 text-[length:var(--tt-font-body)] normal-case tracking-normal">
          Backtest equity curve
        </h2>
        {emptyBody}
      </div>
    )
  }

  if (embedInV2Plot) {
    return (
      <div className="tt-backtest-v2-equity-plot min-w-0">
        <DashboardEquityCurve
          {...chartProps}
          data={data}
          totalTrades={totalTrades}
          variant="desktop"
          v2HeroEmbed
        />
      </div>
    )
  }

  return (
    <div className="backtest-lab-equity-shell mb-0 space-y-2">
      <div className="md:hidden">
        <DashboardEquityCurve
          {...chartProps}
          data={data}
          totalTrades={totalTrades}
          variant="mobile"
        />
      </div>
      <div className="hidden md:block">
        <DashboardEquityCurve
          {...chartProps}
          data={data}
          totalTrades={totalTrades}
          variant="desktop"
        />
      </div>
    </div>
  )
}
