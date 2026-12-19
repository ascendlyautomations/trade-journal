import {
  PRESENTATION_CARD_SURFACE_CLASS,
  PRESENTATION_CARD_HEADING_CLASS,
  PRESENTATION_META_CLASS,
  PRESENTATION_METRIC_VALUE_CLASS,
} from "@/lib/webAppearance/presentationRoles"

/** Legacy panel classes — remapped under [data-tt-scorecard-v2] / dashboard V2 canvas. */
export const scorecardPanelClass =
  `tt-scorecard-v2-card ${PRESENTATION_CARD_SURFACE_CLASS} p-4 md:p-5`

export const scorecardTitleClass = `text-sm ${PRESENTATION_CARD_HEADING_CLASS}`

export const scorecardSubtitleClass = PRESENTATION_META_CLASS

export const scorecardMetricClass =
  `text-2xl md:text-3xl ${PRESENTATION_METRIC_VALUE_CLASS}`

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