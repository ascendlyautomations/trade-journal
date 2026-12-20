"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import DailyCheckInModal from "@/app/components/dashboard/DailyCheckInModal"
import {
  buildCheckInDayDetail,
  formatCheckInDayProfitFactor,
  formatCheckInHistoryDayTitle,
  formatCheckInHistoryTradeCountLabel,
} from "@/lib/psychology/checkInHistory"
import type { TraderDailyCheckIn } from "@/lib/dailyCheckIn/types"
import type { PsychologyReportTrade } from "@/lib/psychology/reports/types"
import {
  formatOptionalPsychologyMoney,
  formatPsychologyMoney,
  formatPsychologyWinRate,
} from "@/lib/psychology/reports/format"
import { stressLabel } from "@/lib/dailyCheckIn/types"
import { formatSleepHoursInput } from "@/lib/dailyCheckIn/validation"
import { upsertDailyCheckIn } from "@/lib/dailyCheckIn/repository"
import type { TraderDailyCheckInDraft } from "@/lib/dailyCheckIn/types"
import { draftFromCheckIn, emptyCheckInDraft } from "@/lib/dailyCheckIn/types"
import { validateCheckInDraft } from "@/lib/dailyCheckIn/validation"
import { supabase } from "@/lib/supabaseClient"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"

type CheckInDayDetailProps = {
  userId: string
  dateKey: string
  checkIns: TraderDailyCheckIn[]
  trades: PsychologyReportTrade[]
  onCheckInSaved: (saved: TraderDailyCheckIn) => void
}

export default function CheckInDayDetail({
  userId,
  dateKey,
  checkIns,
  trades,
  onCheckInSaved,
}: CheckInDayDetailProps) {
  const detail = useMemo(
    () => buildCheckInDayDetail(dateKey, checkIns, trades),
    [checkIns, dateKey, trades]
  )
  const [editOpen, setEditOpen] = useState(false)
  const [draft, setDraft] = useState<TraderDailyCheckInDraft>(() =>
    detail.checkIn
      ? draftFromCheckIn(detail.checkIn)
      : emptyCheckInDraft(dateKey)
  )
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  function openEdit() {
    setDraft(
      detail.checkIn
        ? draftFromCheckIn(detail.checkIn)
        : emptyCheckInDraft(dateKey)
    )
    setSaveError(null)
    setEditOpen(true)
  }

  async function handleSave() {
    const nextDraft = { ...draft, checkInDate: dateKey }
    const message = validateCheckInDraft(nextDraft)
    if (message) {
      setSaveError(message)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      const saved = await upsertDailyCheckIn(supabase, userId, nextDraft)
      onCheckInSaved(saved)
      setEditOpen(false)
    } catch (error) {
      setSaveError(toUserFacingErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const totalPnlClass =
    detail.metrics.tradeCount === 0
      ? ""
      : detail.metrics.totalPnL > 0
        ? "text-[color:var(--tt-positive)]"
        : detail.metrics.totalPnL < 0
          ? "text-[color:var(--tt-negative)]"
          : ""

  return (
    <div className="tt-psych-v2-page-stack min-w-0" data-testid="checkInDay.detail">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 text-lg font-semibold text-[color:var(--tt-text)] max-lg:hidden">
          {formatCheckInHistoryDayTitle(dateKey)}
        </h1>
        <button
          type="button"
          onClick={openEdit}
          className="tt-psych-v2-link-btn"
        >
          Edit Check-In
        </button>
      </div>

      <section className="tt-psych-v2-card">
        <h2 className="tt-psych-v2-section-title">Daily Check-In</h2>
        {detail.checkIn ? (
          <>
            <MetricGrid
              rows={[
                ["Sleep", sleepText(detail.checkIn.sleepHours)],
                ["Sleep Quality", ratingText(detail.checkIn.sleepQuality)],
                ["Morning", ratingText(detail.checkIn.morningRating)],
                [
                  "Stress",
                  detail.checkIn.stressLevel != null
                    ? stressLabel(detail.checkIn.stressLevel)
                    : "—",
                ],
                ["Energy", ratingText(detail.checkIn.energyLevel)],
                ["Focus", ratingText(detail.checkIn.focusLevel)],
              ]}
            />
            {detail.checkIn.notes?.trim() ? (
              <p className="mt-3 text-sm text-[color:var(--tt-text-secondary)]">
                {detail.checkIn.notes}
              </p>
            ) : null}
          </>
        ) : (
          <p className="mt-2 text-sm text-[color:var(--tt-text-secondary)]">
            No check-in logged for this day.
          </p>
        )}
      </section>

      <section className="tt-psych-v2-card">
        <h2 className="tt-psych-v2-section-title">Trading Performance</h2>
        {detail.trades.length === 0 ? (
          <p className="mt-2 text-sm text-[color:var(--tt-text-secondary)]">
            No trades on this day.
          </p>
        ) : (
          <MetricGrid
            rows={[
              ["P&L", formatPsychologyMoney(detail.metrics.totalPnL), totalPnlClass],
              [
                "Trades",
                formatCheckInHistoryTradeCountLabel(detail.metrics.tradeCount),
              ],
              ["Win Rate", formatPsychologyWinRate(detail.metrics.winRate)],
              ["Avg Trade", formatPsychologyMoney(detail.metrics.averagePnL ?? 0)],
              ["Profit Factor", formatCheckInDayProfitFactor(detail.metrics)],
            ]}
          />
        )}
      </section>

      <section className="min-w-0 space-y-2">
        <h2 className="tt-psych-v2-section-title">Trades</h2>
        {detail.trades.length === 0 ? (
          <p className="text-sm text-[color:var(--tt-text-muted)]">No trades to show.</p>
        ) : (
          detail.trades.map((trade) => (
            <Link
              key={trade.id}
              href={`/trade/${trade.id}`}
              className="tt-psych-v2-card tt-psych-v2-card--nested flex items-center justify-between px-4 py-3 no-underline"
            >
              <div>
                <p className="text-sm font-semibold text-[color:var(--tt-text)]">
                  {trade.mode ?? "Trade"}
                </p>
                <p className="text-xs text-[color:var(--tt-text-muted)]">
                  {trade.account_type ?? "—"}
                </p>
              </div>
              <p
                className={`text-sm font-semibold tabular-nums ${
                  trade.pnl == null
                    ? "text-[color:var(--tt-text-muted)]"
                    : trade.pnl > 0
                      ? "text-[color:var(--tt-positive)]"
                      : trade.pnl < 0
                        ? "text-[color:var(--tt-negative)]"
                        : "text-[color:var(--tt-text)]"
                }`}
              >
                {formatOptionalPsychologyMoney(trade.pnl) ?? "—"}
              </p>
            </Link>
          ))
        )}
      </section>

      {editOpen ? (
        <DailyCheckInModal
          open={editOpen}
          dateKey={dateKey}
          draft={draft}
          onDraftChange={setDraft}
          saving={saving}
          errorMessage={saveError}
          onClose={() => {
            if (!saving) setEditOpen(false)
          }}
          onSave={() => void handleSave()}
        />
      ) : null}
    </div>
  )
}

function MetricGrid({
  rows,
}: {
  rows: [string, string, string?][]
}) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {rows.map(([label, value, valueClassName = ""]) => (
        <div key={label} className="tt-psych-v2-metric-tile">
          <p className="tt-psych-v2-metric-label">{label}</p>
          <p className={`tt-psych-v2-metric-value ${valueClassName}`}>{value}</p>
        </div>
      ))}
    </div>
  )
}

function ratingText(value: number | null | undefined): string {
  return value != null ? `${value}/5` : "—"
}

function sleepText(hours: number | null | undefined): string {
  return hours != null ? `${formatSleepHoursInput(hours)}h` : "—"
}
