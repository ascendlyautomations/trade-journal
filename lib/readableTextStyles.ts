/**
 * Readable text hierarchy for dark navy surfaces.
 * Matches Prop Firm Mode / Explore — prefer these over ad-hoc gray-500 / white/40.
 *
 * On routes with `html[data-tt-appearance]`, authenticatedAppearance.css remaps
 * many of these Tailwind utilities to `--tt-*`. Prefer semanticColorContract
 * literals for new authenticated UI.
 *
 * Primary → white | Secondary → gray-300 | Label / muted / placeholder → gray-400
 */
export const READABLE_PRIMARY_CLASS = "text-white"

/** Supporting body copy (still clearly readable). */
export const READABLE_SECONDARY_CLASS = "text-gray-300"

/** Field labels, quiet meta, and helpers (never use gray-500 on dark panels). */
export const READABLE_LABEL_CLASS = "text-gray-400"

/** Alias for helpers / captions — same contrast as labels. */
export const READABLE_HELPER_CLASS = "text-gray-400"

/** Placeholder utility for inputs/textareas on dark surfaces. */
export const READABLE_PLACEHOLDER_CLASS = "placeholder:text-gray-400"

/** Select empty/unselected value and chevrons. */
export const READABLE_PLACEHOLDER_TEXT_CLASS = "text-gray-400"

/** Disabled / inactive option text — muted but visible. */
export const READABLE_DISABLED_TEXT_CLASS = "text-gray-400"

/** Account # / mode tail on picker rows (active + view-only). */
export const READABLE_ACCOUNT_DROPDOWN_META_CLASS =
  "font-normal text-gray-500"

/** “View Only” badge on filter dropdown rows. */
export const READABLE_VIEW_ONLY_BADGE_CLASS = "font-normal text-yellow-600"

/** Empty states and tertiary actions (prefer over faint white/opacity). */
export const READABLE_EMPTY_CLASS = "text-gray-400"

/** Compact field label used in Add Account, trade forms, etc. */
export const READABLE_FIELD_LABEL_CLASS = "text-xs text-gray-400"

/** Compact helper under a field. */
export const READABLE_FIELD_HELPER_CLASS = "mt-1 text-xs text-gray-400"

/** Widget / insight section titles — primary text (hierarchy via weight/size). */
export const READABLE_SECTION_TITLE_CLASS =
  "font-semibold text-[color:var(--tt-text,#ffffff)]"

/** Table header / metric label row on dark panels. */
export const READABLE_TABLE_HEADER_CLASS = "text-gray-400"

/** Default body text on dark glass/solid cards (inheritance fallback). */
export const READABLE_CARD_TEXT_CLASS = "text-gray-100"

/** Standard hairline on dark surfaces — prefer over border-white/5. */
export const READABLE_BORDER_CLASS = "border-white/10"

/** Slightly stronger hairline for inputs / secondary buttons. */
export const READABLE_BORDER_STRONG_CLASS = "border-white/15"

/** Quiet icons / chevrons on navy (matches labels). */
export const READABLE_ICON_CLASS = "text-gray-400"

/* —— Recharts tokens — CSS vars follow authenticated dark/light; fallbacks for OG / legacy. —— */
export const READABLE_CHART_TICK = "var(--tt-chart-tick, #cbd5e1)"
export const READABLE_CHART_GRID = "var(--tt-chart-grid, #334155)"
export const READABLE_CHART_TOOLTIP_BG =
  "var(--tt-chart-tooltip-bg, var(--tt-surface, #0f172a))"
export const READABLE_CHART_TOOLTIP_BORDER =
  "1px solid var(--tt-chart-tooltip-border, var(--tt-border, rgba(255,255,255,0.12)))"
export const READABLE_CHART_TOOLTIP_LABEL = "var(--tt-text-muted, #cbd5e1)"
export const READABLE_CHART_TOOLTIP_ITEM =
  "var(--tt-chart-tooltip-text, var(--tt-text, #ffffff))"
