"use client"

import { formatPnlCurrency } from "@/lib/formatMoney"
import { formatProfitFactor, formatRR } from "@/lib/formatDisplay"
import type { PeriodTradeStats } from "@/lib/periodTradeStats"

type BacktestLabStatsGridProps = {
  periodStats: PeriodTradeStats
  expectancy: number | null
  maxDrawdown: number
  variant?: "default" | "desktop-extended"
}

function pnlValueClassName(value: number): string {
  if (value > 0) return "tt-trades-kpi-value--pos"
  if (value < 0) return "tt-trades-kpi-value--neg"
  return ""
}

function drawdownClassName(maxDrawdown: number): string {
  if (maxDrawdown === 0) return ""
  return "tt-trades-kpi-value--neg"
}

function StatTile({
  label,
  value,
  valueClassName = "",
}: {
  label: string
  value: string
  valueClassName?: string
}) {
  return (
    <div data-tt-trades-kpi className="text-center">
      <p className="tt-trades-kpi-label">{label}</p>
      <p className={`tt-trades-kpi-value ${valueClassName}`.trim()}>{value}</p>
    </div>
  )
}

export function BacktestLabMetricStrip({
  periodStats,
}: {
  periodStats: PeriodTradeStats
}) {
  const winRate =
    periodStats.winRate != null
      ? `${periodStats.winRate.toFixed(1)}%`
      : "0%"
  const netPnlLabel = formatPnlCurrency(periodStats.totalPnl, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })
  const profitFactorLabel = periodStats.profitFactorInfinite
    ? "∞"
    : formatProfitFactor(periodStats.profitFactor)

  const chips = [
    { label: "Trades", value: String(periodStats.totalTrades), tone: "" },
    { label: "Win rate", value: winRate, tone: "" },
    {
      label: "Net P&L",
      value: netPnlLabel,
      tone: pnlValueClassName(periodStats.totalPnl),
    },
    { label: "Profit factor", value: profitFactorLabel, tone: "" },
  ]

  return (
    <div className="tt-backtest-v2-kpi-grid">
      {chips.map((chip) => (
        <div key={chip.label} data-tt-trades-kpi className="text-center">
          <p className="tt-trades-kpi-label">{chip.label}</p>
          <p className={`tt-trades-kpi-value ${chip.tone}`}>{chip.value}</p>
        </div>
      ))}
    </div>
  )
}

export function BacktestLabKeyMetricsAside({
  periodStats,
  expectancy,
  maxDrawdown,
}: {
  periodStats: PeriodTradeStats
  expectancy: number | null
  maxDrawdown: number
}) {
  const profitFactorLabel = periodStats.profitFactorInfinite
    ? "∞"
    : formatProfitFactor(periodStats.profitFactor)
  const expectancyLabel =
    expectancy != null
      ? formatPnlCurrency(expectancy, {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        })
      : "—"

  const rows = [
    {
      label: "Expectancy",
      value: expectancyLabel,
      tone:
        expectancy == null
          ? "tt-backtest-v2-muted"
          : pnlValueClassName(expectancy),
    },
    {
      label: "Max drawdown",
      value: formatPnlCurrency(maxDrawdown, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }),
      tone: drawdownClassName(maxDrawdown),
    },
    { label: "Profit factor", value: profitFactorLabel, tone: "" },
    { label: "Average R", value: formatRR(periodStats.avgRR), tone: "" },
    {
      label: "Avg win / loss",
      value: `${formatPnlCurrency(periodStats.avgWin ?? 0, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} / ${formatPnlCurrency(periodStats.avgLoss ?? 0, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
      tone: "",
    },
    {
      label: "Best / worst",
      value: `${formatPnlCurrency(periodStats.largestWin ?? 0, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} / ${formatPnlCurrency(periodStats.largestLoss ?? 0, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
      tone: "",
    },
  ]

  return (
    <div className="tt-backtest-v2-card flex min-h-0 flex-1 flex-col gap-1.5 p-2.5 md:p-3.5">
      <p className="tt-backtest-v2-section-title">Key statistics</p>
      <dl className="grid gap-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-3 border-b border-[color:var(--tt-border-subtle,var(--tt-border))] pb-2 last:border-0 last:pb-0"
          >
            <dt className="tt-backtest-v2-metric-label">{row.label}</dt>
            <dd
              className={`text-right text-sm font-semibold tabular-nums ${row.tone || "text-[var(--tt-text)]"}`}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export default function BacktestLabStatsGrid({
  periodStats,
  expectancy,
  maxDrawdown,
  variant = "default",
}: BacktestLabStatsGridProps) {
  const winRate =
    periodStats.winRate != null
      ? `${periodStats.winRate.toFixed(1)}%`
      : "0%"

  const profitFactorLabel = periodStats.profitFactorInfinite
    ? "∞"
    : formatProfitFactor(periodStats.profitFactor)

  const pnlClass = pnlValueClassName(periodStats.totalPnl)

  const expectancyClass =
    expectancy == null
      ? "tt-backtest-v2-muted"
      : pnlValueClassName(expectancy)

  const netPnlLabel = formatPnlCurrency(periodStats.totalPnl, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })

  return (
    <>
      <div className="mb-0 flex flex-col gap-2 lg:hidden">
        <div className="tt-backtest-v2-kpi-strip flex w-full">
          {[
            { id: "trades", label: "Trades", value: String(periodStats.totalTrades), className: "" },
            { id: "winRate", label: "Win Rate", value: winRate, className: "" },
            {
              id: "pnl",
              label: "Total PnL",
              value: netPnlLabel,
              className: pnlClass,
            },
            {
              id: "avgRR",
              label: "Avg RR",
              value: formatRR(periodStats.avgRR),
              className: "",
            },
          ].map((chip) => (
            <div key={chip.id} className="tt-backtest-v2-kpi-strip-cell">
              <p className="tt-backtest-v2-kpi-strip-label">{chip.label}</p>
              <p className={`tt-backtest-v2-kpi-strip-value ${chip.className}`.trim()}>
                {chip.value}
              </p>
            </div>
          ))}
        </div>
        <div className="tt-backtest-v2-card px-3 py-2 text-[13px]">
          <span className="tt-backtest-v2-positive font-medium">
            Wins: {periodStats.winningTrades}
          </span>
          <span className="tt-backtest-v2-muted px-1.5">·</span>
          <span className="tt-backtest-v2-negative font-medium">
            Losses: {periodStats.losingTrades}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <StatTile label="Profit factor" value={profitFactorLabel} />
          <StatTile
            label="Expectancy"
            value={
              expectancy != null
                ? formatPnlCurrency(expectancy, {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  })
                : "—"
            }
            valueClassName={expectancyClass}
          />
          <StatTile
            label="Max drawdown"
            value={formatPnlCurrency(maxDrawdown, {
              minimumFractionDigits: 0,
              maximumFractionDigits: 2,
            })}
            valueClassName={drawdownClassName(maxDrawdown)}
          />
          <StatTile
            label="Avg win / loss"
            value={`${formatPnlCurrency(periodStats.avgWin ?? 0, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} / ${formatPnlCurrency(periodStats.avgLoss ?? 0, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
          />
          <StatTile
            label="Best / worst"
            value={`${formatPnlCurrency(periodStats.largestWin ?? 0, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} / ${formatPnlCurrency(periodStats.largestLoss ?? 0, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
          />
          <StatTile
            label="Win / loss streak"
            value={`${periodStats.longestWinStreak} / ${periodStats.longestLossStreak}`}
          />
        </div>
      </div>
      <div
        className={
          variant === "desktop-extended"
            ? "mb-0 hidden grid-cols-2 gap-2 lg:grid lg:grid-cols-4 xl:grid-cols-5"
            : "mb-0 hidden grid-cols-2 gap-2 lg:grid lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
        }
      >
        <StatTile
          label="Net P&L"
          value={netPnlLabel}
          valueClassName={pnlClass}
        />
        <StatTile label="Win rate" value={winRate} />
        <StatTile label="Profit factor" value={profitFactorLabel} />
        <StatTile
          label="Expectancy"
          value={
            expectancy != null
              ? formatPnlCurrency(expectancy, {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 2,
                })
              : "—"
          }
          valueClassName={expectancyClass}
        />
        <StatTile label="Average R" value={formatRR(periodStats.avgRR)} />
        <StatTile
          label="Max drawdown"
          value={formatPnlCurrency(maxDrawdown, {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
          })}
          valueClassName={drawdownClassName(maxDrawdown)}
        />
        <StatTile
          label="Trades"
          value={String(periodStats.totalTrades)}
        />
        <StatTile
          label="Avg win / loss"
          value={`${formatPnlCurrency(periodStats.avgWin ?? 0, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} / ${formatPnlCurrency(periodStats.avgLoss ?? 0, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
        />
        <StatTile
          label="Best / worst trade"
          value={`${formatPnlCurrency(periodStats.largestWin ?? 0, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} / ${formatPnlCurrency(periodStats.largestLoss ?? 0, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
        />
        <StatTile
          label="Win / loss streak"
          value={`${periodStats.longestWinStreak} / ${periodStats.longestLossStreak}`}
        />
      </div>
    </>
  )
}
