/**
 * Shared financial (P/L) presentation for authenticated web.
 * Use for signed profit/loss only — not status, warnings, or categorical long/short hues.
 */

import {
  TT_FINANCIAL_NEGATIVE_CLASS,
  TT_FINANCIAL_POSITIVE_CLASS,
  TT_TEXT_PRIMARY_CLASS,
} from "./webAppearance/semanticColorContract.ts"

export {
  TT_FINANCIAL_NEGATIVE_CLASS,
  TT_FINANCIAL_POSITIVE_CLASS,
} from "./webAppearance/semanticColorContract.ts"

/** Text color for a signed numeric outcome (0 → primary / neutral). */
export function signedPnlTextClass(
  value: number,
  options?: { zeroClass?: string },
): string {
  if (value > 0) return TT_FINANCIAL_POSITIVE_CLASS
  if (value < 0) return TT_FINANCIAL_NEGATIVE_CLASS
  return options?.zeroClass ?? TT_TEXT_PRIMARY_CLASS
}

/** Whether a non-zero value should use positive styling (e.g. win rate thresholds). */
export function isPositiveOutcome(value: number): boolean {
  return value > 0
}

export function outcomeTextClass(
  value: number,
  options?: { treatZeroAsNeutral?: boolean },
): string {
  if (value === 0 && options?.treatZeroAsNeutral !== false) {
    return TT_TEXT_PRIMARY_CLASS
  }
  return signedPnlTextClass(value)
}

/**
 * Ordinary statistics (win rate %, profit factor, R:R) — not signed P/L.
 * Use status/categorical styling only when semantics are explicitly non-financial.
 */
export function metricStatisticValueClass(): string {
  return TT_TEXT_PRIMARY_CLASS
}