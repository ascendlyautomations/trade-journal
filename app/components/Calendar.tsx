"use client"

import { useMemo, useState } from "react"
import { formatPnlCurrency, formatPnlWholeDollars } from "../../lib/formatMoney"
import { tradeScreenshotPublicUrl } from "@/lib/storagePublicUrl"
import TradeScreenshotImage from "@/app/components/trade/TradeScreenshotImage"
import { formatEST } from "@/lib/formatEST"
import { formatRR, formatTradePoints } from "@/lib/formatDisplay"
import { resolveTradePoints } from "@/lib/resolveTradePoints"
import { toDateKey } from "@/lib/formatDate"
import {
  getDashboardTradingDayKey,
  resolveDashboardTradeTimeSource,
} from "@/lib/dashboardTradeDate"
import { publicAccountBadgeFromTrade } from "@/lib/publicAccountPrivacy"
import {
  accountRowForTrade,
  formatTradeAccountNameSizeLine,
  type TradeAccountDisplayInput,
} from "@/lib/tradeAccountDisplay"
import {
  ProfileCalendarDayTradeRow,
  ProfileCalendarTradeDetailModal,
} from "@/app/components/profile/ProfileCalendarDayTrades"
import { cn } from "@/app/components/ui/cn"
type TradeLike = {
  id: string | number
  created_at: string
  pnl: number | null
  ticker?: string | null
  direction?: string | null
  image_url?: string | null
  rr?: number | string | null
  points?: number | string | null
  entry_price?: number | string | null
  exit_price?: number | string | null
  session?: string | null
  mode?: string | null
  account_type?: string | null
  account_size?: string | null
  account_name?: string | null
  account_number?: string | null
  account_id?: string | number | null
  account?: {
    name?: string | null
    account_size?: string | null
    account_number?: string | null
  } | null
  strategy?: string | null
  trade_date?: string | null
}

type NormalizedTrade = TradeLike & { estKey: string }

type CalendarProps = {
  trades: TradeLike[]
  accountById?: Record<
    string,
    { name?: string | null; account_size?: string | null }
  >
  showAccountFilter?: boolean
  showControls?: boolean
  /** When false, only account-type badges are shown (no names, sizes, or numbers). */
  showAccountIdentifiers?: boolean
  /** Profile calendar uses constrained day-trade cards and detail modal layout. */
  dayTradePresentation?: "legacy" | "profile"
  /** Profile Web V2 semantic calendar (IMP-14D); only with `dayTradePresentation="profile"`. */
  appearanceV2?: boolean
}

function profileCalDayModifiers(
  tradeCount: number,
  totalPnl: number
): "win" | "loss" | "breakeven" | null {
  if (tradeCount <= 0) return null
  if (totalPnl > 0) return "win"
  if (totalPnl < 0) return "loss"
  return "breakeven"
}

function accountContextLine(
  trade: TradeLike,
  showAccountIdentifiers: boolean,
  accountById?: CalendarProps["accountById"]
): string | null {
  const modeLower = String(trade.mode ?? "").toLowerCase().trim()
  if (modeLower === "backtest") return null

  if (!showAccountIdentifiers) {
    return publicAccountBadgeFromTrade(trade)
  }

  const accountRow = accountRowForTrade(
    trade as TradeAccountDisplayInput,
    accountById
  )
  const accountLine = formatTradeAccountNameSizeLine(
    trade as TradeAccountDisplayInput,
    accountRow
  )
  if (trade.account_type && accountLine) {
    return `${trade.account_type} · ${accountLine}`
  }
  return accountLine || null
}

export default function Calendar({
  trades,
  accountById,
  showAccountFilter = false,
  showControls = false,
  showAccountIdentifiers = true,
  dayTradePresentation = "legacy",
  appearanceV2 = false,
}: CalendarProps) {
  const profileDayTrades = dayTradePresentation === "profile"
  const profileV2 = appearanceV2 && profileDayTrades
  void showAccountFilter
  void showControls

  const now = new Date()
  const [monthDate, setMonthDate] = useState(
    new Date(now.getFullYear(), now.getMonth(), 1)
  )
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [selectedTrade, setSelectedTrade] = useState<NormalizedTrade | null>(
    null
  )

  const normalizedTrades = useMemo((): NormalizedTrade[] => {
    return (trades || []).map((trade) => ({
      ...trade,
      estKey: getDashboardTradingDayKey(trade) ?? "",
    }))
  }, [trades])

  const byDay = useMemo(() => {
    const map: Record<string, NormalizedTrade[]> = {}
    for (const t of normalizedTrades) {
      if (!t.estKey) continue
      if (!map[t.estKey]) map[t.estKey] = []
      map[t.estKey].push(t)
    }
    return map
  }, [normalizedTrades])

  const monthLabel = monthDate.toLocaleString(undefined, {
    month: "long",
    year: "numeric",
  })

  const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1)
  const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0)
  const startWeekday = monthStart.getDay()
  const totalDays = monthEnd.getDate()

  const cells: Array<{ date: Date | null }> = []
  for (let i = 0; i < startWeekday; i++) cells.push({ date: null })
  for (let d = 1; d <= totalDays; d++) {
    cells.push({ date: new Date(monthDate.getFullYear(), monthDate.getMonth(), d) })
  }
  while (cells.length % 7 !== 0) {
    cells.push({ date: null })
  }
  const weeks: Array<Array<{ date: Date | null }>> = []
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7))
  }

  const getWeekTotal = (week: Array<{ date: Date | null }>) => {
    return week.reduce((total, cell) => {
      if (!cell.date) return total
      const key = toDateKey(
        cell.date.getFullYear(),
        cell.date.getMonth(),
        cell.date.getDate()
      )
      const dayTotal = (byDay[key] || []).reduce(
        (sum, trade) => sum + (Number(trade.pnl) || 0),
        0
      )
      return total + dayTotal
    }, 0)
  }

  const tradesForDay = selectedDay
    ? normalizedTrades.filter((trade) => trade.estKey === selectedDay)
    : []
  const sortedDayTrades = useMemo(() => {
    return [...tradesForDay].sort((a, b) =>
      String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""))
    )
  }, [tradesForDay])
  const totalPnl = tradesForDay.reduce(
    (sum, t) => sum + (Number(t.pnl) || 0),
    0
  )

  const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

  return (
    <div
      className={
        profileV2
          ? "tt-profile-v2-calendar-card"
          : "tt-web-calendar space-y-4 rounded-xl border border-white/10 bg-white/[0.03] p-4"
      }
    >
      <div
        className={
          profileV2
            ? "tt-profile-v2-cal-toolbar"
            : "flex items-center justify-between"
        }
      >
        <button
          type="button"
          onClick={() =>
            setMonthDate(
              new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, 1)
            )
          }
          className={
            profileV2
              ? "tt-profile-v2-cal-nav-btn"
              : "rounded bg-white/10 px-3 py-1 text-sm hover:bg-white/20"
          }
        >
          Prev
        </button>
        <p
          className={
            profileV2 ? "tt-profile-v2-cal-period" : "text-sm font-medium text-white"
          }
        >
          {monthLabel}
        </p>
        <button
          type="button"
          onClick={() =>
            setMonthDate(
              new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1)
            )
          }
          className={
            profileV2
              ? "tt-profile-v2-cal-nav-btn"
              : "rounded bg-white/10 px-3 py-1 text-sm hover:bg-white/20"
          }
        >
          Next
        </button>
      </div>

      <div
        className={
          profileV2
            ? "tt-profile-v2-cal-weekdays"
            : "grid grid-cols-7 gap-2 text-center text-xs text-gray-400"
        }
      >
        {weekdayLabels.map((d) => (
          <p key={d}>{d}</p>
        ))}
      </div>

      <div className={profileV2 ? "space-y-3" : "space-y-2"}>
        {weeks.map((week, weekIndex) => {
          const weekTotal = getWeekTotal(week)
          return (
            <div
              key={`week-${weekIndex}`}
              className={profileV2 ? "tt-profile-v2-cal-week-row" : undefined}
            >
              {profileV2 ? (
                <div className="tt-profile-v2-cal-week-grid">
                  {week.map((cell, idx) => {
                    if (!cell.date) {
                      return (
                        <div
                          key={`empty-v2-${weekIndex}-${idx}`}
                          className="tt-profile-v2-cal-day-cell tt-profile-v2-cal-day-cell--empty"
                          aria-hidden
                        />
                      )
                    }
                    const key = toDateKey(
                      cell.date.getFullYear(),
                      cell.date.getMonth(),
                      cell.date.getDate()
                    )
                    const dayTrades = byDay[key] || []
                    const totalPnl = dayTrades.reduce(
                      (sum, t) => sum + (Number(t.pnl) || 0),
                      0
                    )
                    const outcome = profileCalDayModifiers(
                      dayTrades.length,
                      totalPnl
                    )
                    return (
                      <button
                        key={`v2-${key}`}
                        type="button"
                        onClick={() => setSelectedDay(key)}
                        className={cn(
                          "tt-profile-v2-cal-day-cell",
                          outcome === "win" && "tt-profile-v2-cal-day-cell--win",
                          outcome === "loss" && "tt-profile-v2-cal-day-cell--loss",
                          outcome === "breakeven" &&
                            "tt-profile-v2-cal-day-cell--breakeven",
                          selectedDay === key &&
                            "tt-profile-v2-cal-day-cell--selected"
                        )}
                      >
                        <span className="tt-profile-v2-cal-day-num">
                          {cell.date.getDate()}
                        </span>
                        {dayTrades.length > 0 ? (
                          <span
                            className={cn(
                              "tt-profile-v2-cal-day-pnl",
                              totalPnl > 0 && "tt-profile-v2-cal-day-pnl--pos",
                              totalPnl < 0 && "tt-profile-v2-cal-day-pnl--neg"
                            )}
                          >
                            {formatPnlWholeDollars(totalPnl)}
                          </span>
                        ) : null}
                        {dayTrades.length > 0 ? (
                          <span className="tt-profile-v2-cal-day-trades">
                            {dayTrades.length === 1
                              ? "1 tr"
                              : `${dayTrades.length} tr`}
                          </span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-7 gap-2 md:hidden">
                    {week.map((cell, idx) => {
                      if (!cell.date) {
                        return (
                          <div
                            key={`empty-mobile-${weekIndex}-${idx}`}
                            className="aspect-square w-full rounded-lg border border-white/10 bg-white/[0.02]"
                          />
                        )
                      }
                      const key = toDateKey(
                        cell.date.getFullYear(),
                        cell.date.getMonth(),
                        cell.date.getDate()
                      )
                      const dayTrades = byDay[key] || []
                      const totalPnl = dayTrades.reduce(
                        (sum, t) => sum + (Number(t.pnl) || 0),
                        0
                      )
                      const active = selectedDay === key
                      return (
                        <button
                          key={`mobile-${key}`}
                          type="button"
                          onClick={() => setSelectedDay(key)}
                          className={`relative z-10 flex aspect-square w-full cursor-pointer flex-col items-center justify-center rounded-lg border px-1 py-1 text-center text-xs transition md:p-2 md:text-sm ${
                            dayTrades.length === 0
                              ? "border-white/15 bg-[#0b1220] text-gray-100"
                              : totalPnl >= 0
                                ? "tt-v2-fin-pill--pos text-[color:var(--tt-text)]"
                                : "tt-v2-fin-pill--neg text-[color:var(--tt-text)]"
                          } ${active ? "ring-2 ring-blue-400" : ""}`}
                        >
                          <p className="w-full truncate text-center text-sm font-semibold leading-tight">
                            {cell.date.getDate()}
                          </p>
                          {dayTrades.length ? (
                            <p className="mt-0.5 w-full truncate text-center text-[11px] font-medium leading-tight text-white/90">
                              {formatPnlWholeDollars(totalPnl)}
                            </p>
                          ) : null}
                        </button>
                      )
                    })}
                  </div>

                  <div className="hidden grid-cols-7 gap-2 md:grid">
                    {week.map((cell, idx) => {
                      if (!cell.date) {
                        return (
                          <div
                            key={`empty-${weekIndex}-${idx}`}
                            className="h-14 rounded bg-transparent"
                          />
                        )
                      }
                      const key = toDateKey(
                        cell.date.getFullYear(),
                        cell.date.getMonth(),
                        cell.date.getDate()
                      )
                      const dayTrades = byDay[key] || []
                      const totalPnl = dayTrades.reduce(
                        (sum, t) => sum + (Number(t.pnl) || 0),
                        0
                      )
                      const active = selectedDay === key
                      return (
                        <button
                          key={`desktop-${key}`}
                          type="button"
                          onClick={() => setSelectedDay(key)}
                          className={`h-14 rounded p-1 text-left text-xs transition ${
                            dayTrades.length === 0
                              ? "bg-white/5 text-gray-400"
                              : totalPnl >= 0
                                ? "tt-v2-fin-pill--pos"
                                : "tt-v2-fin-pill--neg"
                          } ${active ? "ring-1 ring-blue-400" : ""}`}
                        >
                          <p>{cell.date.getDate()}</p>
                          {dayTrades.length ? (
                            <p className="mt-1 text-[10px] font-medium">
                              {formatPnlWholeDollars(totalPnl)}
                            </p>
                          ) : null}
                        </button>
                      )
                    })}
                  </div>
                </>
              )}

              <div className="mt-1 flex justify-end pr-1">
                <span
                  className={
                    profileV2
                      ? cn(
                          "tt-profile-v2-cal-week-total",
                          weekTotal >= 0
                            ? "tt-profile-v2-cal-week-total--pos"
                            : "tt-profile-v2-cal-week-total--neg"
                        )
                      : `rounded-full px-3 py-1 text-xs font-semibold ${
                          weekTotal >= 0
                            ? "tt-v2-fin-pill--pos"
                            : "tt-v2-fin-pill--neg"
                        }`
                  }
                >
                  Week: {formatPnlWholeDollars(weekTotal)}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      <div
        className={
          profileV2
            ? "tt-profile-v2-cal-day-panel"
            : `mx-auto mt-6 w-full rounded-xl border border-white/10 bg-[#020617]/80 p-5 backdrop-blur-md ${
                profileDayTrades ? "max-w-3xl" : "max-w-2xl"
              }`
        }
      >
        {!selectedDay ? (
          <p
            className={
              profileV2 ? "tt-profile-v2-tab-empty" : "text-sm text-gray-400"
            }
          >
            Select a day to view trades.
          </p>
        ) : tradesForDay.length === 0 ? (
          <p
            className={
              profileV2 ? "tt-profile-v2-tab-empty" : "text-sm text-gray-400"
            }
          >
            No trades on this day.
          </p>
        ) : (
          <div>
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2
                className={
                  profileV2
                    ? "tt-profile-v2-cal-day-panel-title"
                    : "text-lg font-semibold text-white"
                }
              >
                Trades on {selectedDay}
              </h2>
              <span
                className={
                  profileV2
                    ? "tt-profile-v2-cal-day-panel-meta"
                    : "text-sm text-gray-400"
                }
              >
                {sortedDayTrades.length} trades
              </span>
            </div>

            <div className="mb-4">
              {profileV2 ? (
                <span
                  className="tt-profile-v2-cal-day-pnl-total"
                  data-sentiment={totalPnl >= 0 ? "positive" : "negative"}
                >
                  {formatPnlCurrency(totalPnl)}
                </span>
              ) : (
                <span
                  className={`text-xl font-semibold ${
                    totalPnl >= 0 ? "text-[color:var(--tt-positive)]" : "text-[color:var(--tt-negative)]"
                  }`}
                >
                  {formatPnlCurrency(totalPnl)}
                </span>
              )}
            </div>

            <div className="mt-3 space-y-3">
              {sortedDayTrades.map((trade) => {
                const img = tradeScreenshotPublicUrl(trade.image_url)
                const pnl = Number(trade.pnl) || 0
                const modeLower = String(trade.mode ?? "").toLowerCase().trim()
                const accountLineWithType = accountContextLine(
                  trade,
                  showAccountIdentifiers,
                  accountById
                )

                if (profileDayTrades) {
                  return (
                    <ProfileCalendarDayTradeRow
                      key={String(trade.id)}
                      trade={trade}
                      imageSrc={img}
                      modeLower={modeLower}
                      accountLineWithType={accountLineWithType}
                      onOpen={() => setSelectedTrade(trade)}
                    />
                  )
                }

                return (
                  <div
                    key={String(trade.id)}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedTrade(trade)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        setSelectedTrade(trade)
                      }
                    }}
                    className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-black/40 p-3 transition hover:bg-black/60 sm:gap-4 sm:p-4"
                  >
                    {img ? (
                      <TradeScreenshotImage
                        src={img}
                        preset="trade-thumb"
                        className="h-16 w-auto shrink-0 rounded-lg border border-white/10 sm:h-20"
                        logContext="calendar-trade-list"
                      />
                    ) : null}

                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-white">
                        {trade.ticker || "—"} • {trade.direction || "—"}
                      </p>
                      <p className="text-sm text-gray-400">
                        {formatEST(trade.created_at)}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-400">
                        {trade.rr != null && trade.rr !== "" ? (
                          <span>RR: {formatRR(trade.rr)}</span>
                        ) : null}
                        {resolveTradePoints(trade) !== null ? (
                          <span>Pts: {formatTradePoints(trade)}</span>
                        ) : null}
                        {trade.session ? <span>{trade.session}</span> : null}
                        {modeLower === "backtest" ? (
                          <span className="text-blue-300/90">Backtest</span>
                        ) : null}
                      </div>
                      {modeLower !== "backtest" && accountLineWithType ? (
                        <p className="mt-1 text-xs text-gray-400">
                          {accountLineWithType}
                        </p>
                      ) : null}
                      {trade.strategy ? (
                        <p className="mt-1 text-xs text-blue-400">
                          {trade.strategy}
                        </p>
                      ) : null}
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={`text-sm font-bold tabular-nums sm:text-base ${
                          pnl >= 0 ? "text-[color:var(--tt-positive)]" : "text-[color:var(--tt-negative)]"
                        }`}
                      >
                        {formatPnlCurrency(pnl)}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {selectedTrade
        ? (() => {
            const img = tradeScreenshotPublicUrl(selectedTrade.image_url)
            const modeLower = String(selectedTrade.mode ?? "")
              .toLowerCase()
              .trim()
            const accountLineWithType = accountContextLine(
              selectedTrade,
              showAccountIdentifiers,
              accountById
            )

            if (profileDayTrades) {
              return (
                <ProfileCalendarTradeDetailModal
                  trade={selectedTrade}
                  imageSrc={img}
                  modeLower={modeLower}
                  accountLineWithType={accountLineWithType}
                  onClose={() => setSelectedTrade(null)}
                />
              )
            }

            const pnl = Number(selectedTrade.pnl) || 0
            return (
              <div
                className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 p-4"
                onClick={() => setSelectedTrade(null)}
              >
                <div
                  className="tt-pres-overlay-panel max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-4 text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm font-semibold text-white">Trade</p>
                    <button
                      type="button"
                      onClick={() => setSelectedTrade(null)}
                      className="text-gray-400 hover:text-white"
                    >
                      ✕
                    </button>
                  </div>
                  {img ? (
                    <TradeScreenshotImage
                      src={img}
                      preset="trade-thumb"
                      maxHeightPx={192}
                      className="mb-3 rounded-lg border border-white/10"
                      logContext="calendar-trade"
                    />
                  ) : null}
                  <p className="text-sm text-gray-300">
                    {selectedTrade.ticker || "—"} •{" "}
                    {selectedTrade.direction || "—"}
                  </p>
                  <p className="mt-1 text-sm text-gray-400">
                    {formatEST(selectedTrade.created_at)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-400">
                    {selectedTrade.rr != null && selectedTrade.rr !== "" ? (
                      <span>RR: {formatRR(selectedTrade.rr)}</span>
                    ) : null}
                    {resolveTradePoints(selectedTrade) !== null ? (
                      <span>Pts: {formatTradePoints(selectedTrade)}</span>
                    ) : null}
                    {selectedTrade.session ? (
                      <span>{selectedTrade.session}</span>
                    ) : null}
                    {modeLower === "backtest" ? (
                      <span className="text-blue-300/90">Backtest</span>
                    ) : null}
                  </div>
                  {modeLower !== "backtest" && accountLineWithType ? (
                    <p className="mt-2 text-xs text-gray-400">
                      {accountLineWithType}
                    </p>
                  ) : null}
                  {selectedTrade.strategy ? (
                    <p className="mt-1 text-xs text-blue-400">
                      {selectedTrade.strategy}
                    </p>
                  ) : null}
                  <p
                    className={`mt-3 text-lg font-bold tabular-nums ${
                      pnl >= 0 ? "text-[color:var(--tt-positive)]" : "text-[color:var(--tt-negative)]"
                    }`}
                  >
                    {formatPnlCurrency(pnl)}
                  </p>
                </div>
              </div>
            )
          })()
        : null}
    </div>
  )
}
