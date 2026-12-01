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
      <div className="flex flex-col items-center px-2 py-6 text-center sm:py-8 max-md:py-5">
        <p className="tt-backtest-v2-muted max-w-md text-sm leading-relaxed">
          Log backtest trades to chart cumulative P&amp;L for your current
          filters. Backtest data stays separate from live dashboard history.
        </p>
        <button type="button" onClick={onLogTrade} className="tt-backtest-v2-btn-primary mt-4">
          Log Backtest Trade
        </button>
      </div>
    )
    if (embedInV2Plot) return emptyBody
    return (
      <div className="backtest-lab-section-card mb-5">
        <h2 className="backtest-lab-section-title mb-2">Backtest equity curve</h2>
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
    <div className="backtest-lab-equity-shell mb-5 space-y-3">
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
