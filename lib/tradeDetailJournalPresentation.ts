import { formatMoneyUnknown, formatNumberUnknown, formatRR } from "./formatDisplay.ts"
import {
  type AccountRowForDisplay,
  formatTradeAccountNameSizeLine,
  safeAccountNumberLabel,
} from "./tradeAccountDisplay.ts"
import {
  buildJournalRrPresentation,
  journalExecutionTimingLine,
  journalSessionLabel,
  journalStrategyLabel,
  journalTargetedRrLabel,
  journalHoldDurationLine,
  resolveJournalTradeSide,
  tradeHasJournalPsychology,
} from "./tradesJournalCardPresentation.ts"
import { resolveRealizedRr } from "./tradePointsAndRealizedRr.ts"
import { hasStoredTradePoints } from "./resolveTradePoints.ts"
import { computeActualPoints, formatSignedPoints } from "./tradePointsAndRealizedRr.ts"
import { storedPlannedDollarRisk } from "./plannedTradeRisk.ts"
import { resolveTradeModeBadgeLabel } from "./tradeMode.ts"
import { tradeExecutionDateLabel, tradeExecutionClockLabel } from "./tradeSocialDetailDisplay.ts"

export type JournalDetailMetric = {
  id: string
  label: string
  value: string
  tone?: "positive" | "negative" | "neutral"
  /** When set, UI should render signed financial presentation (e.g. realized P&L). */
  financialValue?: number | null
  sub?: string | null
  sub2?: string | null
}

export function isJournalTradeDetailOwner(
  userId: string | undefined,
  trade: { user_id?: unknown } | null | undefined
): boolean {
  if (!userId || !trade?.user_id) return false
  return String(trade.user_id) === String(userId)
}

export function buildJournalDetailSummaryMetrics(
  trade: Record<string, unknown>
): JournalDetailMetric[] {
  const pnl = Number(trade.pnl)
  const pnlTone =
    Number.isFinite(pnl) && pnl > 0
      ? "positive"
      : Number.isFinite(pnl) && pnl < 0
        ? "negative"
        : "neutral"
  const rr = buildJournalRrPresentation(trade)
  const contracts = trade.contracts ?? trade.quantity ?? trade.size
  const pointsTargeted = hasStoredTradePoints(trade.points)
    ? formatSignedPoints(Number(trade.points))
    : null
  const actualPoints = formatSignedPoints(computeActualPoints(trade))
  const realized = resolveRealizedRr(trade)

  const rows: JournalDetailMetric[] = [
    {
      id: "pnl",
      label: "Realized P&L",
      value: Number.isFinite(pnl)
        ? formatMoneyUnknown(pnl, { empty: "—" })
        : "—",
      tone: pnlTone,
      financialValue: Number.isFinite(pnl) ? pnl : null,
    },
    {
      id: "contracts",
      label: "Contracts",
      value: formatNumberUnknown(contracts, "—"),
    },
    {
      id: "duration",
      label: "Hold",
      value: journalHoldDurationLine(trade) ?? "—",
    },
  ]

  if (pointsTargeted) {
    rows.push({
      id: "points-targeted",
      label: "Points targeted",
      value: pointsTargeted,
    })
  }
  if (actualPoints !== "—") {
    rows.push({
      id: "points-actual",
      label: "Actual points",
      value: actualPoints,
    })
  }
  if (rr.targeted) {
    rows.push({ id: "targeted-rr", label: "Targeted R:R", value: rr.targeted })
  }
  if (rr.realized != null) {
    rows.push({
      id: "realized-rr",
      label: "Realized R:R",
      value: formatRR(rr.realized),
    })
  }
  if (rr.maxRrReached) {
    rows.push({
      id: "max-rr",
      label: "Max R:R reached",
      value: rr.maxRrReached,
    })
  }

  return rows
}

export function buildJournalDetailExecutionMetrics(
  trade: Record<string, unknown>
): JournalDetailMetric[] {
  const session = journalSessionLabel(trade)
  const strategy = journalStrategyLabel(trade)
  const planned = storedPlannedDollarRisk(trade.dollar_risk)
  const entryDate = tradeExecutionDateLabel(
    trade.entry_time as string | undefined
  )
  const entryClock = tradeExecutionClockLabel(trade.entry_time as string | undefined)
  const exitDate = tradeExecutionDateLabel(trade.exit_time as string | undefined)
  const exitClock = tradeExecutionClockLabel(trade.exit_time as string | undefined)

  const rows: JournalDetailMetric[] = [
    {
      id: "entry",
      label: "Entry",
      value: formatMoneyUnknown(trade.entry_price ?? trade.entry, {
        empty: "—",
      }),
      sub: entryDate || null,
      sub2: entryClock || null,
    },
    {
      id: "exit",
      label: "Exit",
      value: formatMoneyUnknown(trade.exit_price ?? trade.exit, { empty: "—" }),
      sub: exitDate || null,
      sub2: exitClock || null,
    },
  ]

  if (trade.stop_loss != null && String(trade.stop_loss).trim() !== "") {
    rows.push({
      id: "stop",
      label: "Stop loss",
      value: formatMoneyUnknown(trade.stop_loss, { empty: "—" }),
    })
  }
  if (trade.take_profit != null && String(trade.take_profit).trim() !== "") {
    rows.push({
      id: "tp",
      label: "Take profit",
      value: formatMoneyUnknown(trade.take_profit, { empty: "—" }),
    })
  }
  if (session) {
    rows.push({ id: "session", label: "Session", value: session })
  }
  if (strategy) {
    rows.push({ id: "strategy", label: "Strategy / setup", value: strategy })
  }
  if (planned != null) {
    rows.push({
      id: "planned-risk",
      label: "Planned risk ($)",
      value: formatMoneyUnknown(planned, { empty: "—" }),
    })
  }
  const fees = trade.commission ?? trade.fees
  if (fees != null && String(fees).trim() !== "") {
    rows.push({
      id: "fees",
      label: "Commissions / fees",
      value: formatMoneyUnknown(fees, { empty: "—" }),
    })
  }

  return rows
}

export function journalDetailIdentityLine(
  trade: Record<string, unknown>,
  accountRow?: AccountRowForDisplay | null
): {
  ticker: string
  side: string
  modeBadge: string | null
  accountLine: string | null
  accountNumber: string | null
  timingLine: string | null
  hasPsychology: boolean
} {
  const accountLine = formatTradeAccountNameSizeLine(trade, accountRow)
  const accountNumber = safeAccountNumberLabel(accountRow?.account_number)
  return {
    ticker: String(trade.ticker ?? "").trim() || "—",
    side: resolveJournalTradeSide(trade),
    modeBadge: resolveTradeModeBadgeLabel(trade, accountRow),
    accountLine: accountLine || null,
    accountNumber,
    timingLine: journalExecutionTimingLine(trade),
    hasPsychology: tradeHasJournalPsychology(trade),
  }
}

export { journalTargetedRrLabel, tradeHasJournalPsychology }