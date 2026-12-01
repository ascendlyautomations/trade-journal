import type { TradingSessionLabel } from "./tradingSession"

/**
 * Appearance-aware categorical colors (Web V2).
 * Chart fills and swatches resolve from CSS custom properties on `html[data-tt-appearance]`.
 * Use label utility classes for readable categorical text on light surfaces.
 */

export const CATEGORICAL_LONG_LABEL_CLASS = "tt-cat-long-label"
export const CATEGORICAL_SHORT_LABEL_CLASS = "tt-cat-short-label"
export const CATEGORICAL_BALANCED_LABEL_CLASS = "tt-cat-balanced-label"
export const CATEGORICAL_NEUTRAL_LABEL_CLASS = "tt-cat-neutral-label"

type SessionBucket = TradingSessionLabel

const SESSION_LABEL_CLASS: Record<SessionBucket, string> = {
  "NY AM": "tt-cat-session-ny-am-label",
  "NY Lunch": "tt-cat-session-ny-lunch-label",
  "NY PM": "tt-cat-session-ny-pm-label",
  London: "tt-cat-session-london-label",
  Asia: "tt-cat-session-asia-label",
  After: "tt-cat-session-after-label",
}

const SESSION_FILL_VAR: Record<SessionBucket, string> = {
  "NY AM": "var(--tt-cat-session-ny-am)",
  "NY Lunch": "var(--tt-cat-session-ny-lunch)",
  "NY PM": "var(--tt-cat-session-ny-pm)",
  London: "var(--tt-cat-session-london)",
  Asia: "var(--tt-cat-session-asia)",
  After: "var(--tt-cat-session-after)",
}

const SESSION_INACTIVE_SWATCH_VAR: Record<SessionBucket, string> = {
  "NY AM": "var(--tt-cat-session-ny-am-swatch-inactive)",
  "NY Lunch": "var(--tt-cat-session-ny-lunch-swatch-inactive)",
  "NY PM": "var(--tt-cat-session-ny-pm-swatch-inactive)",
  London: "var(--tt-cat-session-london-swatch-inactive)",
  Asia: "var(--tt-cat-session-asia-swatch-inactive)",
  After: "var(--tt-cat-session-after-swatch-inactive)",
}

export function sessionCategoricalFill(name: SessionBucket): string {
  return SESSION_FILL_VAR[name]
}

export function sessionCategoricalInactiveSwatch(name: SessionBucket): string {
  return SESSION_INACTIVE_SWATCH_VAR[name]
}

export function sessionCategoricalLabelClass(name: SessionBucket): string {
  return SESSION_LABEL_CLASS[name]
}

export const CATEGORICAL_NEUTRAL_FILL = "var(--tt-cat-neutral)"