/** Shared typography for dashboard insight cards (Performance, Strategy, Edge, Risk, Warnings). */

import {
  READABLE_EMPTY_CLASS,
  READABLE_PRIMARY_CLASS,
  READABLE_SECONDARY_CLASS,
  READABLE_SECTION_TITLE_CLASS,
} from "@/lib/readableTextStyles"
import {
  TT_FINANCIAL_NEGATIVE_CLASS,
  TT_FINANCIAL_POSITIVE_CLASS,
  TT_TEXT_SECONDARY_CLASS,
} from "@/lib/webAppearance/semanticColorContract"

export const dashboardInsightCardClass =
  "rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] p-2.5 shadow-[var(--tt-shadow-card)] max-lg:px-2.5 max-lg:pb-2 max-lg:pt-2 lg:p-4"

/** Card / widget titles — primary text (hierarchy via size/weight). */
export const dashboardInsightTitleClass = `mb-1.5 max-lg:mb-1 lg:mb-2 text-[11px] lg:text-sm font-semibold ${READABLE_SECTION_TITLE_CLASS}`

export const dashboardInsightHelperClass = `mb-2 max-lg:mb-1.5 lg:mb-3 text-[11px] lg:text-sm leading-relaxed ${READABLE_SECONDARY_CLASS}`

export const dashboardInsightBodyClass = `text-[11px] lg:text-sm ${READABLE_SECONDARY_CLASS}`

export const dashboardInsightEmptyClass = `text-[11px] lg:text-sm ${READABLE_EMPTY_CLASS}`

export const dashboardInsightLabelClass = TT_TEXT_SECONDARY_CLASS

export const dashboardInsightMetricValueClass =
  "text-[11px] lg:text-sm font-semibold"

export const dashboardInsightMetricPositiveClass = `text-[11px] lg:text-sm font-semibold ${TT_FINANCIAL_POSITIVE_CLASS}`

export const dashboardInsightMetricNegativeClass = `text-[11px] lg:text-sm font-semibold ${TT_FINANCIAL_NEGATIVE_CLASS}`

export const dashboardInsightMetricNeutralClass = `text-[11px] lg:text-sm font-semibold ${READABLE_PRIMARY_CLASS}`

/** Compact widget subsection label (e.g. Trades by Session). */
export const dashboardWidgetSubtitleClass = `mb-1.5 text-[11px] lg:mb-2 lg:text-sm ${TT_TEXT_SECONDARY_CLASS}`

/** Stat card metric title — brighter on mobile for navy contrast. */
export const dashboardStatLabelClass = `mb-0.5 text-[11px] lg:mb-1 lg:text-sm ${TT_TEXT_SECONDARY_CLASS}`

/** Card section heading inside a widget (Streaks, Trading Hours, …). */
export const dashboardWidgetSectionTitleClass = `mb-1.5 max-lg:mb-1 text-[11px] font-semibold lg:mb-2 lg:text-sm ${READABLE_SECTION_TITLE_CLASS}`

/** Standard dashboard widget / chart card heading (authenticated canvas). */
export const dashboardWidgetHeadingClass =
  "tt-dash-section-title mb-2 max-lg:mb-1 lg:mb-3 text-xs lg:text-base"

/**
 * Mobile-only nested card labels (Hold Time cells, streak titles, etc.).
 * Prefer over gray-400/500 on navy — values stay white.
 */
export const dashboardMobileNestedLabelClass = "text-[10px] text-gray-200"

/** Mobile helper / caption under a value. */
export const dashboardMobileHelperClass = "text-[10px] text-gray-300"
