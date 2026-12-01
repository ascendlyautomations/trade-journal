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

function pnlClassName(value: number): string {
  if (value > 0) return "tt-backtest-v2-positive"
  if (value < 0) return "tt-backtest-v2-negative"
  return "text-[var(--tt-text)]"
}

function StatTile({
  label,
  value,
  valueClassName = "text-[var(--tt-bl-control-text)]",
}: {
  label: string
  value: string
  valueClassName?: string
}) {
  return (
    <div className="backtest-lab-stat-tile">
      <p className="backtest-lab-stat-label">{label}</p>
      <p className={`backtest-lab-stat-value ${valueClassName}`}>{value}</p>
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
      tone: pnlClassName(periodStats.totalPnl),
    },
    { label: "Profit factor", value: profitFactorLabel, tone: "" },
  ]

  return (
    <div className="tt-backtest-v2-kpi-grid">
      {chips.map((chip) => (
        <div key={chip.label} className="tt-backtest-v2-kpi-tile">
          <p className="tt-backtest-v2-kpi-label">{chip.label}</p>
          <p className={`tt-backtest-v2-kpi-value ${chip.tone}`}>{chip.value}</p>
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
          : pnlClassName(expectancy),
    },
    {
      label: "Max drawdown",
      value: formatPnlCurrency(maxDrawdown, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }),
      tone: "tt-backtest-v2-negative",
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
    <div className="tt-backtest-v2-card flex min-h-0 flex-1 flex-col gap-2 p-3 md:p-4">
      <p className="tt-backtest-v2-section-title">Key statistics</p>
      <dl className="grid gap-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-3 border-b border-[color:var(--tt-border-subtle,var(--tt-border))] pb-2 last:border-0 last:pb-0"
          >
            <dt className="tt-backtest-v2-muted text-xs font-medium">{row.label}</dt>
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

  const pnlClass = pnlClassName(periodStats.totalPnl)

  const expectancyClass =
    expectancy == null
      ? "tt-backtest-v2-muted"
      : pnlClassName(expectancy)

  const netPnlLabel = formatPnlCurrency(periodStats.totalPnl, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })

  return (
    <>
      <div className="mb-3 space-y-2 md:hidden">
        <div className="flex w-full overflow-hidden rounded-[14px] border border-[var(--tt-bl-card-border)] bg-[var(--tt-bl-card-bg)]">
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
          ].map((chip, index) => (
            <div
              key={chip.id}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 py-2 ${
                index > 0 ? "border-l border-[var(--tt-bl-card-border)]" : ""
              }`}
            >
              <p className="max-w-full text-center text-[9px] leading-[1.15] text-[var(--tt-bl-control-muted)]">
                {chip.label}
              </p>
              <p
                className={`max-w-full truncate text-center text-[12px] font-semibold leading-tight tabular-nums text-[var(--tt-bl-control-text)] ${chip.className}`}
              >
                {chip.value}
              </p>
            </div>
          ))}
        </div>
        <div className="rounded-[14px] border border-[var(--tt-bl-card-border)] bg-[var(--tt-bl-card-bg)] px-3 py-2 text-[13px]">
          <span className="font-medium text-emerald-400">
            Wins: {periodStats.winningTrades}
          </span>
          <span className="px-1.5 text-[var(--tt-bl-control-muted)]">·</span>
          <span className="font-medium text-red-400">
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
            valueClassName="text-red-400"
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
            ? "mb-4 hidden grid-cols-2 gap-3 lg:grid lg:grid-cols-4 xl:grid-cols-5"
            : "mb-4 hidden grid-cols-2 gap-3 md:grid md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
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
          valueClassName="text-red-400"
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
