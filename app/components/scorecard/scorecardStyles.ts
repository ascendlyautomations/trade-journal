/** Legacy panel classes — remapped under [data-tt-scorecard-v2] / dashboard V2 canvas. */
export const scorecardPanelClass =
  "tt-scorecard-v2-card rounded-xl border border-white/10 bg-white/5 p-4 md:p-5 dark:border-white/10 dark:bg-white/5"

export const scorecardTitleClass =
  "text-sm font-semibold text-[color:var(--tt-text)]"

export const scorecardSubtitleClass =
  "text-xs text-[color:var(--tt-text-muted)]"

export const scorecardMetricClass =
  "text-2xl font-bold tabular-nums text-[color:var(--tt-text)] md:text-3xl"

export const scorecardBarTrackClass =
  "h-2 w-full overflow-hidden rounded-full bg-[color:var(--tt-surface-nested)]"

export const scorecardBarTrackThinClass =
  "h-1 w-full overflow-hidden rounded-full bg-[color:var(--tt-surface-nested)]"

export function scorecardBarFillClass(score: number | null): string {
  if (score == null) return "h-full w-0 bg-[color:var(--tt-text-disabled)]"
  if (score >= 70) return "h-full rounded-full bg-[color:var(--tt-positive)] transition-all"
  if (score >= 45) return "h-full rounded-full bg-[color:var(--tt-warning)] transition-all"
  return "h-full rounded-full bg-[color:var(--tt-negative)] transition-all"
}

export const SCORECARD_DASHBOARD_SECTION_TITLE = "TradeTraxs Scorecard"