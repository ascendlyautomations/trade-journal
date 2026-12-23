/**
 * Readable text hierarchy for authenticated surfaces (`html[data-tt-appearance]`).
 * Prefer these over ad-hoc Tailwind grays; maps to canonical `--tt-*` tokens.
 *
 * @deprecated Prefer imports from `lib/webAppearance/semanticColorContract.ts` in new code.
 */

export const READABLE_PRIMARY_CLASS = "text-[color:var(--tt-text)]"

export const READABLE_SECONDARY_CLASS = "text-[color:var(--tt-text-secondary)]"

export const READABLE_LABEL_CLASS = "text-[color:var(--tt-text-muted)]"

export const READABLE_HELPER_CLASS = "text-[color:var(--tt-text-muted)]"

export const READABLE_PLACEHOLDER_CLASS =
  "placeholder:text-[color:var(--tt-text-placeholder)]"

export const READABLE_PLACEHOLDER_TEXT_CLASS = "text-[color:var(--tt-text-placeholder)]"

export const READABLE_DISABLED_TEXT_CLASS = "text-[color:var(--tt-text-disabled)]"

export const READABLE_ACCOUNT_DROPDOWN_META_CLASS =
  "font-normal text-[color:var(--tt-text-muted)]"

/** “View Only” badge — semantic warning, not primary accent. */
export const READABLE_VIEW_ONLY_BADGE_CLASS =
  "font-normal text-[color:var(--tt-warning)]"

export const READABLE_EMPTY_CLASS = "text-[color:var(--tt-text-muted)]"

export const READABLE_FIELD_LABEL_CLASS = "text-xs text-[color:var(--tt-text-muted)]"

export const READABLE_FIELD_HELPER_CLASS = "mt-1 text-xs text-[color:var(--tt-text-muted)]"

export const READABLE_SECTION_TITLE_CLASS =
  "font-semibold text-[color:var(--tt-text)]"

export const READABLE_TABLE_HEADER_CLASS = "text-[color:var(--tt-text-muted)]"

export const READABLE_CARD_TEXT_CLASS = "text-[color:var(--tt-text)]"

export const READABLE_BORDER_CLASS = "border-[color:var(--tt-border)]"

export const READABLE_BORDER_STRONG_CLASS = "border-[color:var(--tt-border-strong)]"

export const READABLE_ICON_CLASS = "text-[color:var(--tt-text-muted)]"

export const READABLE_CHART_TICK = "var(--tt-chart-tick)"
export const READABLE_CHART_GRID = "var(--tt-chart-grid)"
export const READABLE_CHART_TOOLTIP_BG = "var(--tt-chart-tooltip-bg)"
export const READABLE_CHART_TOOLTIP_BORDER =
  "1px solid var(--tt-chart-tooltip-border)"
export const READABLE_CHART_TOOLTIP_LABEL = "var(--tt-text-muted)"
export const READABLE_CHART_TOOLTIP_ITEM = "var(--tt-chart-tooltip-text)"