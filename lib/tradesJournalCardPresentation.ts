import { formatShortDateTimeEST } from "./formatDate.ts"
import { formatMoneyUnknown, formatNumberUnknown, formatRR } from "./formatDisplay.ts"
import { mobileWebJournalPointsLabel, mobileWebJournalRrLabel } from "./mobileWebTradesPresentation.ts"
import { resolveTradePoints, hasStoredTradePoints } from "./resolveTradePoints.ts"
import {
  parsePositiveTargetedRr,
  resolveRealizedRr,
  type TradeRealizedRrSource,
} from "./tradePointsAndRealizedRr.ts"
import { hasStoredRr } from "./tradeRr.ts"
import { resolveTradeDurationLabel } from "./tradeTimingDisplay.ts"

export type JournalTradeSide = "Long" | "Short" | "Unknown"

export type JournalVisibilityKind = "public" | "private" | "followers"

export type JournalMetricCell = {
  id: string
  label: string
  value: string
}

export type JournalRrPresentation = {
  targeted: string | null
  realized: string | null
  maxRrReached: string | null
  fullTp: boolean
  earlyExit: boolean
}

export function resolveJournalTradeSide(trade: {
  direction?: unknown
  side?: unknown
  entry_price?: unknown
  exit_price?: unknown
  entry?: unknown
  exit?: unknown
}): JournalTradeSide {
  const raw = String(trade.direction ?? trade.side ?? "").trim()
  if (/^long$/i.test(raw)) return "Long"
  if (/^short$/i.test(raw)) return "Short"
  const entry = Number(trade.entry_price ?? trade.entry)
  const exit = Number(trade.exit_price ?? trade.exit)
  if (Number.isFinite(entry) && Number.isFinite(exit) && exit !== entry) {
    return exit > entry ? "Long" : "Short"
  }
  return "Unknown"
}

/** Native `journalRRText` — targeted plan R:R only (`1:2.5`), not realized. */
export function journalTargetedRrLabel(trade: { rr?: unknown }): string | null {
  const targeted = parsePositiveTargetedRr(trade.rr)
  if (targeted == null) return null
  return mobileWebJournalRrLabel(targeted)
}

export function journalRealizedRrLabel(
  trade: TradeRealizedRrSource | null | undefined
): string | null {
  const realized = resolveRealizedRr(trade)
  if (realized == null) return null
  return formatRR(realized)
}

export function journalMaxRrReachedLabel(trade: { max_rr_reached?: unknown }): string | null {
  if (!hasStoredRr(trade.max_rr_reached)) return null
  return formatRR(trade.max_rr_reached)
}

export type JournalRrTradeSource = TradeRealizedRrSource & {
  max_rr_reached?: unknown
  full_tp?: boolean | null
  early_exit?: boolean | null
}

export function buildJournalRrPresentation(trade: JournalRrTradeSource): JournalRrPresentation {
  return {
    targeted: journalTargetedRrLabel(trade),
    realized: journalRealizedRrLabel(trade),
    maxRrReached: journalMaxRrReachedLabel(trade),
    fullTp: trade.full_tp === true,
    earlyExit: trade.early_exit === true,
  }
}

export function resolveJournalVisibility(trade: {
  is_public?: unknown
  visibility?: unknown
}): JournalVisibilityKind {
  const raw = String(trade.visibility ?? "").trim().toLowerCase()
  if (raw === "public") return "public"
  if (raw === "followers" || raw === "followers_only") return "followers"
  if (raw === "private") return "private"
  return trade.is_public === true ? "public" : "private"
}

export function journalVisibilityTitle(kind: JournalVisibilityKind): string {
  switch (kind) {
    case "public":
      return "Public"
    case "followers":
      return "Followers"
    default:
      return "Private"
  }
}

export function journalSessionLabel(trade: { session?: unknown }): string | null {
  const raw = String(trade.session ?? "").trim()
  return raw || null
}

export function journalStrategyLabel(trade: {
  strategy?: unknown
  setup?: unknown
}): string | null {
  const strategy = String(trade.strategy ?? "").trim()
  if (strategy) return strategy
  const setup = String(trade.setup ?? "").trim()
  return setup || null
}

export function journalPointsLabels(trade: TradeRealizedRrSource): {
  points: string | null
  pointsTargeted: string | null
} {
  const targetedStored = hasStoredTradePoints(trade.points)
    ? formatNumberUnknown(trade.points)
    : null
  const resolved = resolveTradePoints(trade)
  const points =
    resolved != null
      ? formatNumberUnknown(resolved)
      : targetedStored
  return {
    points,
    pointsTargeted: targetedStored,
  }
}

function buildArrowRow(left: string | null, right: string | null): string | null {
  if (left && right) return `${left} → ${right}`
  return left || right || null
}

function journalEntryExitTimestamps(trade: {
  entry_time?: string | null
  exit_time?: string | null
  trade_date?: string | null
  date?: string | null
  created_at?: string | null
}): { entry: string | null; exit: string | null } {
  const entryStamp =
    formatShortDateTimeEST(trade.entry_time || trade.trade_date || trade.date) ||
    null
  const exitStamp =
    formatShortDateTimeEST(trade.exit_time || trade.created_at) || null
  return { entry: entryStamp, exit: exitStamp }
}

/** Entry/exit clock line for journal cards (legacy arrow separator). */
export function journalExecutionTimeRangeLine(trade: {
  entry_time?: string | null
  exit_time?: string | null
  trade_date?: string | null
  date?: string | null
  created_at?: string | null
}): string | null {
  const { entry, exit } = journalEntryExitTimestamps(trade)
  return buildArrowRow(entry, exit)
}

/** Entry – exit with hold duration on one line, e.g. `6/2/26 10:15 AM – 6/2/26 11:20 AM (1h 5m)`. */
export function journalExecutionTimingLine(
  trade: {
    entry_time?: string | null
    exit_time?: string | null
    trade_date?: string | null
    date?: string | null
    created_at?: string | null
    duration_text?: unknown
    duration_seconds?: unknown
  }
): string | null {
  const { entry, exit } = journalEntryExitTimestamps(trade)
  let range: string | null = null
  if (entry && exit) range = `${entry} – ${exit}`
  else if (entry) range = entry
  else if (exit) range = exit

  const duration = resolveTradeDurationLabel(trade)
  if (range && duration) return `${range} (${duration})`
  return range ?? duration
}

export function journalHoldDurationLine(
  trade: Parameters<typeof resolveTradeDurationLabel>[0]
): string | null {
  return resolveTradeDurationLabel(trade)
}

export function buildJournalExecutionMetricCells(
  trade: JournalRrTradeSource & {
    session?: unknown
    strategy?: unknown
    setup?: unknown
    contracts?: unknown
    quantity?: unknown
    size?: unknown
    entry_price?: unknown
    exit_price?: unknown
    entry?: unknown
    exit?: unknown
  }
): JournalMetricCell[] {
  const rr = buildJournalRrPresentation(trade)
  const { points, pointsTargeted } = journalPointsLabels(trade)
  const strategy = journalStrategyLabel(trade)
  const session = journalSessionLabel(trade)
  const contracts = trade.contracts ?? trade.quantity ?? trade.size

  const cells: JournalMetricCell[] = [
    {
      id: "entry",
      label: "Entry",
      value: formatMoneyUnknown(trade.entry_price ?? trade.entry, { empty: "—" }),
    },
    {
      id: "exit",
      label: "Exit",
      value: formatMoneyUnknown(trade.exit_price ?? trade.exit, { empty: "—" }),
    },
  ]

  if (rr.targeted) {
    cells.push({
      id: "targeted-rr",
      label: "Targeted R:R",
      value: rr.targeted,
    })
  }

  if (rr.realized != null) {
    cells.push({
      id: "realized-rr",
      label: "Realized R:R",
      value: rr.realized,
    })
  }

  if (points) {
    cells.push({
      id: "points",
      label: pointsTargeted && pointsTargeted !== points ? "Points (actual)" : "Points",
      value: points,
    })
  } else if (pointsTargeted) {
    cells.push({
      id: "points-targeted",
      label: "Points Targeted",
      value: pointsTargeted,
    })
  }

  cells.push({
    id: "contracts",
    label: "Contracts",
    value: formatNumberUnknown(contracts, "—"),
  })

  if (session) {
    cells.push({ id: "session", label: "Session", value: session })
  }

  if (strategy) {
    cells.push({ id: "strategy", label: "Strategy", value: strategy })
  }

  if (rr.maxRrReached) {
    cells.push({
      id: "max-rr",
      label: "Max R:R Reached",
      value: rr.maxRrReached,
    })
  }

  return cells
}

export function tradeHasJournalPsychology(trade: {
  confidence?: unknown
  emotion?: unknown
  followed_plan?: unknown
  mistake_type?: unknown
  market_condition?: unknown
  timeframe?: unknown
  news_event?: unknown
  trade_type?: unknown
  psychology_notes?: unknown
}): boolean {
  return (
    (trade.confidence != null && trade.confidence !== "") ||
    (trade.emotion != null && String(trade.emotion).trim() !== "") ||
    trade.followed_plan != null ||
    (trade.mistake_type != null && String(trade.mistake_type).trim() !== "") ||
    (trade.market_condition != null &&
      String(trade.market_condition).trim() !== "") ||
    (trade.timeframe != null && String(trade.timeframe).trim() !== "") ||
    trade.news_event != null ||
    (trade.trade_type != null && String(trade.trade_type).trim() !== "") ||
    (trade.psychology_notes != null &&
      String(trade.psychology_notes).trim() !== "")
  )
}