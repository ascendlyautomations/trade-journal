/** Hold-time buckets aligned with iOS `TradeHistoryHoldDurationBuckets` / dashboard labels. */

export const TRADES_HOLD_DURATION_LABELS = [
  "<5m",
  "5–15m",
  "15–60m",
  "1–4h",
  "4h+",
] as const

export type TradesHoldDurationLabel =
  (typeof TRADES_HOLD_DURATION_LABELS)[number]

type SecondsRange = { lower: number; upper: number }

function rangeForLabel(label: string): SecondsRange | null {
  switch (label) {
    case "<5m":
      return { lower: 0, upper: 300 }
    case "5–15m":
    case "5-15m":
      return { lower: 300, upper: 900 }
    case "15–60m":
    case "15-60m":
      return { lower: 900, upper: 3_600 }
    case "1–4h":
    case "1-4h":
      return { lower: 3_600, upper: 14_400 }
    case "4h+":
      return { lower: 14_400, upper: Number.POSITIVE_INFINITY }
    default:
      return null
  }
}

function tradeHoldSeconds(trade: {
  entry_time?: unknown
  exit_time?: unknown
  duration_seconds?: unknown
}): number | null {
  const fromField = Number(trade.duration_seconds)
  if (Number.isFinite(fromField) && fromField > 0) return fromField

  const entryRaw = trade.entry_time ?? null
  const exitRaw = trade.exit_time ?? null
  if (!entryRaw || !exitRaw) return null
  const entry = new Date(String(entryRaw))
  const exit = new Date(String(exitRaw))
  if (Number.isNaN(entry.getTime()) || Number.isNaN(exit.getTime())) return null
  const seconds = (exit.getTime() - entry.getTime()) / 1000
  return seconds > 0 ? seconds : null
}

export function tradeMatchesHoldDurationBucket(
  trade: {
    entry_time?: unknown
    exit_time?: unknown
    duration_seconds?: unknown
  },
  bucketLabel: string | null | undefined
): boolean {
  const label = bucketLabel?.trim()
  if (!label) return true
  const range = rangeForLabel(label)
  if (!range) return true
  const seconds = tradeHoldSeconds(trade)
  if (seconds == null) return false
  return seconds >= range.lower && seconds < range.upper
}