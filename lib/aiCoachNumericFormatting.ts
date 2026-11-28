/** Display rules injected into coach system prompts. */
export const AI_COACH_NUMERIC_DISPLAY_RULES = `NUMERIC DISPLAY (in replies only; facts JSON values are authoritative):
- Win rates: express as percentages with at most one decimal (facts use 0–1 fractions; multiply by 100).
- Monetary values (average P&L, expectancy): currency with exactly two decimals (e.g. $124.50).
- Risk-reward: consistent short form such as 1.8:1 when discussing R:R from facts.
- Never show long floating-point strings (e.g. 0.333333333 or $12.3456789).`

/** Round a 0–1 win-rate fraction for prompt display (preserves analytics precision upstream). */
export function roundWinRateFractionForPrompt(value: number): number {
  return Math.round(value * 1000) / 1000
}

export function roundMoneyForPrompt(value: number): number {
  return Math.round(value * 100) / 100
}

export function roundPercentForPrompt(value: number): number {
  return Math.round(value * 10) / 10
}

export function roundNullableForPrompt(
  value: number | null | undefined,
  round: (n: number) => number
): number | null | undefined {
  if (value == null || Number.isNaN(value)) return value ?? null
  return round(value)
}