"use client"

import { useMemo } from "react"
import MobileWebTradeJournalCard from "@/app/components/mobile/trades/MobileWebTradeJournalCard"
import { MOBILE_WEB_CARD_CLASS } from "@/lib/mobileWebPageSurface"
import { formatRR } from "@/lib/formatDisplay"
import { groupTradesForTradesPageDisplay } from "@/lib/copyTradePresentation"

export type MobileWebCalendarSelectedDayStats = {
  totalTradesForDay: number
  totalPnlForDay: number
  winRateForDay: number
  avgRRForDay: number | null
  winningTrades: number
  losingTrades: number
}

type AccountRow = Record<string, unknown>

function toneClass(value: number) {
  if (!Number.isFinite(value) || value === 0) {
    return "text-[color:var(--tt-text,#1f2328)]"
  }
  return value > 0 ? "text-emerald-400" : "text-red-400"
}

function MetricCard({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: string
}) {
  return (
    <div className={`${MOBILE_WEB_CARD_CLASS} min-w-0 px-3 py-2.5`}>
      <p className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--tt-text-muted,#57606a)]">
        {label}
      </p>
      <p
        className={`mt-0.5 text-[15px] font-semibold tabular-nums ${
          tone ?? "text-[color:var(--tt-text,#1f2328)]"
        }`}
      >
        {value}
      </p>
    </div>
  )
}

export default function MobileWebCalendarSelectedDayPanel({
  displayDateLabel,
  stats,
  trades,
  accountById,
  formatPnl,
  grossProfit,
  grossLoss,
  onOpenTrade,
  onEditTrade,
  onDeleteTrade,
  onSendTrade,
  onAnalyzeTrade,
  onImageClick,
}: {
  displayDateLabel: string
  stats: MobileWebCalendarSelectedDayStats | null
  trades: readonly Record<string, unknown>[]
  accountById: Record<string, AccountRow>
  formatPnl: (value: number) => string
  grossProfit: number
  grossLoss: number
  onOpenTrade: (trade: { id: string | number }) => void
  onEditTrade: (trade: Record<string, unknown>) => void
  onDeleteTrade: (tradeId: string) => void
  onSendTrade: (trade: Record<string, unknown>) => void
  onAnalyzeTrade: (trade: Record<string, unknown>) => void
  onImageClick: (url: string) => void
}) {
  const items = useMemo(
    () => groupTradesForTradesPageDisplay(trades as never[]),
    [trades]
  )

  if (!stats) return null

  const tradeCountLabel =
    stats.totalTradesForDay === 0
      ? "No trades"
      : stats.totalTradesForDay === 1
        ? "1 trade"
        : `${stats.totalTradesForDay} trades`

  return (
    <section
      className="tt-mobile-web-calendar-selected-day space-y-3 md:hidden"
      aria-label={`Trades on ${displayDateLabel}`}
      data-tt-mobile-calendar-selected-day
    >
      <div className={`${MOBILE_WEB_CARD_CLASS} px-4 py-3`}>
        <p className="text-[11px] font-semibold text-[color:var(--tt-text-muted,#57606a)]">
          <span>Net P&amp;L</span>
          <span className="mx-1.5 opacity-60">|</span>
          <span>{tradeCountLabel}</span>
        </p>
        <p
          className={`mt-1 text-[28px] font-semibold leading-tight tabular-nums ${toneClass(
            stats.totalPnlForDay
          )}`}
        >
          {formatPnl(stats.totalPnlForDay)}
        </p>
      </div>

      {stats.totalTradesForDay > 0 ? (
        <div className="grid grid-cols-2 gap-2">
          <MetricCard label="Wins" value={String(stats.winningTrades)} />
          <MetricCard label="Losses" value={String(stats.losingTrades)} />
          <MetricCard
            label="Gross profit"
            value={formatPnl(grossProfit)}
            tone={grossProfit > 0 ? "text-emerald-400" : undefined}
          />
          <MetricCard
            label="Gross loss"
            value={formatPnl(grossLoss)}
            tone={grossLoss < 0 ? "text-red-400" : undefined}
          />
          <MetricCard
            label="Win rate"
            value={`${stats.winRateForDay.toFixed(1)}%`}
          />
          <MetricCard
            label="Avg R:R"
            value={
              stats.avgRRForDay != null ? formatRR(stats.avgRRForDay) : "—"
            }
          />
        </div>
      ) : null}

      <div className="space-y-2">
        <h3 className="px-0.5 text-[15px] font-semibold text-[color:var(--tt-text,#1f2328)]">
          Trades
        </h3>
        {items.length === 0 ? (
          <p className="px-0.5 text-sm text-[color:var(--tt-text-muted,#57606a)]">
            No trades on this day.
          </p>
        ) : (
          <TradeList
            items={items}
            accountById={accountById}
            onOpenTrade={onOpenTrade}
            onEditTrade={onEditTrade}
            onDeleteTrade={onDeleteTrade}
            onSendTrade={onSendTrade}
            onAnalyzeTrade={onAnalyzeTrade}
            onImageClick={onImageClick}
          />
        )}
      </div>
    </section>
  )
}

function TradeList({
  items,
  accountById,
  onOpenTrade,
  onEditTrade,
  onDeleteTrade,
  onSendTrade,
  onAnalyzeTrade,
  onImageClick,
}: {
  items: ReturnType<typeof groupTradesForTradesPageDisplay>
  accountById: Record<string, AccountRow>
  onOpenTrade: (trade: { id: string | number }) => void
  onEditTrade: (trade: Record<string, unknown>) => void
  onDeleteTrade: (tradeId: string) => void
  onSendTrade: (trade: Record<string, unknown>) => void
  onAnalyzeTrade: (trade: Record<string, unknown>) => void
  onImageClick: (url: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      {items.map((item) => {
        const trade =
          item.kind === "copyGroup" ? item.representative : item.trade
        const tradeId = String(trade.id ?? "")
        return (
          <div
            key={item.kind === "copyGroup" ? item.batchKey : tradeId}
            className="w-full min-w-0"
          >
            <MobileWebTradeJournalCard
              trade={trade}
              copyGroupMembers={
                item.kind === "copyGroup" ? item.members : undefined
              }
              copyModeSummary={
                item.kind === "copyGroup" ? item.modeSummary : null
              }
              accountRow={accountById[String(trade.account_id ?? "")]}
              onOpen={onOpenTrade}
              onEdit={onEditTrade}
              onDelete={onDeleteTrade}
              onSendClick={onSendTrade}
              onAnalyze={onAnalyzeTrade}
              onImageClick={onImageClick}
            />
          </div>
        )
      })}
    </div>
  )
}