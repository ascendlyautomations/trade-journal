/** Display rules injected into all TradeTraxs AI coach system prompts. */
export const AI_COACH_NUMERIC_DISPLAY_RULES = `NUMERIC DISPLAY (in replies only; facts/context JSON values stay authoritative for logic):
- Win rates and percentages: at most two decimal places in prose; drop unnecessary trailing zeros (e.g. 62.5%, not 62.500% or 0.625 displayed raw).
- Monetary values (P&L, expectancy, average dollar outcomes): use a consistent currency style with two decimals (e.g. $124.50).
- Risk-reward: compact forms such as 1.8:1; at most two decimals on each side.
- Never paste long floating-point strings (e.g. 0.333333333, $12.3456789). Round for human-readable display only.`

/** Round a 0–1 win-rate fraction for prompt embedding (full precision remains upstream). */
export function roundWinRateFractionForPrompt(value: number): number {
  return Math.round(value * 1000) / 1000
}

export function roundMoneyForPrompt(value: number): number {
  return Math.round(value * 100) / 100
}

export function roundPercentForPrompt(value: number): number {
  return Math.round(value * 100) / 100
}

export function roundNullableForPrompt(
  value: number | null | undefined,
  round: (n: number) => number
): number | null | undefined {
  if (value == null || Number.isNaN(value)) return value ?? null
  return round(value)
}