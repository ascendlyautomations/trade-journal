/**
 * Canonical presentation roles for authenticated Web V2.
 * Single source for equivalent semantic UI — use with presentation components or
 * `data-tt-pres-role` on migrated surfaces.
 *
 * Naming: *metric-label* = secondary field label; never "section-label" for metrics.
 */

export const PRESENTATION_ROLE_ATTR = "data-tt-pres-role" as const

export type PresentationFinancialRole =
  | "financial-positive"
  | "financial-negative"
  | "financial-neutral"
  | "financial-missing"

export type PresentationHeadingRole =
  | "page-heading"
  | "section-heading"
  | "card-heading"
  | "subsection-heading"

export type PresentationRole =
  | PresentationHeadingRole
  | "metric-label"
  | "metric-value"
  | PresentationFinancialRole
  | "body"
  | "meta"
  | "text-action"
  | "status-positive"
  | "status-negative"
  | "status-warning"
  | "icon"

/** App / page title */
export const PRESENTATION_PAGE_HEADING_CLASS =
  "tt-v2-display text-[color:var(--tt-text)]"

/** Major section title within a page */
export const PRESENTATION_SECTION_HEADING_CLASS =
  "tt-v2-title text-[color:var(--tt-text)]"

/** Title on a card or panel */
export const PRESENTATION_CARD_HEADING_CLASS =
  "text-[length:var(--tt-font-section)] font-[number:var(--tt-weight-semibold)] leading-[var(--tt-leading-tight)] text-[color:var(--tt-text)]"

/** Smaller in-card section title */
export const PRESENTATION_SUBSECTION_HEADING_CLASS =
  "text-[length:var(--tt-font-body)] font-[number:var(--tt-weight-semibold)] text-[color:var(--tt-text)]"

/** Field / KPI strip labels */
export const PRESENTATION_METRIC_LABEL_CLASS =
  "text-[length:var(--tt-font-caption)] font-normal text-[color:var(--tt-text-secondary)]"

/** Non-financial numeric or text metrics */
export const PRESENTATION_METRIC_VALUE_CLASS =
  "font-[number:var(--tt-weight-semibold)] font-variant-numeric tabular-nums text-[color:var(--tt-text)]"

export const PRESENTATION_BODY_CLASS =
  "tt-v2-body text-[color:var(--tt-text-secondary)]"

export const PRESENTATION_META_CLASS =
  "text-[length:var(--tt-font-caption)] text-[color:var(--tt-text-tertiary,var(--tt-text-muted))]"

export const PRESENTATION_TEXT_ACTION_CLASS =
  "font-semibold text-[color:var(--tt-text-link,var(--tt-accent))] transition hover:text-[color:var(--tt-text)] hover:underline"

export const PRESENTATION_CARD_SURFACE_CLASS =
  "rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] shadow-[var(--tt-shadow-card)]"

export const PRESENTATION_NESTED_SURFACE_CLASS =
  "rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border-subtle)] bg-[color:var(--tt-surface-nested)]"

/** DOM attribute values for `data-tt-pres-surface-level` (page / card / nested). */
export const PRESENTATION_SURFACE_LEVEL_ATTR = "data-tt-pres-surface-level" as const

export const PRESENTATION_SURFACE_LEVEL_CARD = "card" as const
export const PRESENTATION_SURFACE_LEVEL_NESTED = "nested" as const

/**
 * Primary L1 mobile card shell (pairs with `v2LegacyGlassSurfaceHierarchy.css` hook
 * `.tt-mobile-web-primary-card`).
 */
export const MOBILE_WEB_PRIMARY_CARD_SURFACE_CLASS =
  "tt-mobile-web-primary-card rounded-[14px] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] shadow-[var(--tt-shadow-card)]"

export const PRESENTATION_SELECTED_SURFACE_CLASS =
  "bg-[color:var(--tt-selected)]"

export const PRESENTATION_STATUS_POSITIVE_CLASS =
  "text-[color:var(--tt-positive)]"

export const PRESENTATION_STATUS_NEGATIVE_CLASS =
  "text-[color:var(--tt-negative)]"

export const PRESENTATION_STATUS_WARNING_CLASS =
  "text-[color:var(--tt-warning)]"

export const PRESENTATION_ICON_CLASS =
  "text-[color:var(--tt-text-secondary)]"

export const PRESENTATION_HEADING_ROLE_CLASS: Record<PresentationHeadingRole, string> = {
  "page-heading": PRESENTATION_PAGE_HEADING_CLASS,
  "section-heading": PRESENTATION_SECTION_HEADING_CLASS,
  "card-heading": PRESENTATION_CARD_HEADING_CLASS,
  "subsection-heading": PRESENTATION_SUBSECTION_HEADING_CLASS,
}