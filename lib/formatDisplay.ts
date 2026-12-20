import { formatPnlCurrency, type PnlFormatOptions } from "./formatMoney"
import { signedPnlTextClass } from "./financialPresentation"
import { formatHoldDurationFromTimes } from "./tradeTimingDisplay.ts"
import {
  resolveTradePoints,
  type TradePointsSource,
} from "./resolveTradePoints"

export type FormatUnknownOptions = PnlFormatOptions & {
  /** Shown when value is null/undefined/NaN (TradeCard uses "-", share cards use "—"). */
  empty?: string
}

/**
 * P&L-style currency for unknown trade fields (matches TradeCard / trades list).
 */
export function formatMoneyUnknown(
  value: unknown,
  opts: FormatUnknownOptions = {}
): string {
  const empty = opts.empty ?? "-"
  if (value === null || value === undefined) return empty
  const number = Number(value)
  if (Number.isNaN(number)) return empty
  return formatPnlCurrency(number, opts)
}

/** Non-currency numeric display (RR, size, etc.). */
export function formatNumberUnknown(value: unknown, empty = "-"): string {
  if (value === null || value === undefined) return empty
  if (typeof value === "string" && value.trim() === "") return empty
  const number = Number(value)
  if (Number.isNaN(number)) return empty
  return number.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })
}

export function formatDecimal(value: number, maxFractionDigits = 2): string {
  if (!Number.isFinite(value)) return "—"
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  })
}

/** Null means there are no losing trades. A real 0 is still shown as 0. */
export function formatProfitFactor(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—"
  return formatDecimal(value)
}

export function formatRR(value: unknown, empty = "—"): string {
  return formatNumberUnknown(value, empty)
}

export function formatPoints(value: unknown, empty = "—"): string {
  return formatNumberUnknown(value, empty)
}

/** Stored trade points when present; otherwise directional fallback from prices. */
export function formatTradePoints(
  trade: TradePointsSource | null | undefined,
  empty = "—"
): string {
  const resolved = resolveTradePoints(trade)
  if (resolved === null) return empty
  return formatPoints(resolved, empty)
}

export function formatSignedPnlDisplay(value: unknown, empty = "—"): string {
  if (value === null || value === undefined) return empty
  const number = Number(value)
  if (!Number.isFinite(number)) return empty
  const formatted = formatPnlCurrency(number, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })
  return number > 0 ? `+${formatted}` : formatted
}

/** Trades list/detail cards — always show cents (e.g. +$1,031.70). */
export function formatSignedTradeCardPnl(value: unknown, empty = "—"): string {
  if (value === null || value === undefined) return empty
  const number = Number(value)
  if (!Number.isFinite(number)) return empty
  const formatted = formatPnlCurrency(number, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return number > 0 ? `+${formatted}` : formatted
}

/**
 * Human-readable duration from entry/exit timestamps (TradeCard / trades page).
 */
export function getDurationFromTimes(
  start: string | null | undefined,
  end: string | null | undefined
): string | null {
  return formatHoldDurationFromTimes(start, end)
}

export function pnlIsPositive(value: unknown): boolean | null {
  if (value === null || value === undefined) return null
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  return n >= 0
}

export type PnlTextColorVariant = "emerald" | "green"

/**
 * Tailwind text class for signed P&L (matches feed/explore/calendar conventions).
 */
export function pnlTextClassName(
  value: unknown,
  opts?: {
    variant?: PnlTextColorVariant
    zeroClass?: string
    invalidClass?: string
  }
): string {
  if (value === null || value === undefined) {
    return opts?.invalidClass ?? "text-[color:var(--tt-text-muted)]"
  }
  const n = Number(value)
  if (!Number.isFinite(n)) {
    return opts?.invalidClass ?? "text-[color:var(--tt-text-muted)]"
  }
  return signedPnlTextClass(n, { zeroClass: opts?.zeroClass })
}
