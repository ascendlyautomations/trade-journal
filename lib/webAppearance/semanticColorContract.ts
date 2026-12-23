/**
 * Canonical semantic color contract (authenticated Web V2).
 *
 * Hierarchy is expressed with typography (size, weight, letter-spacing), not
 * arbitrary per-heading hues. Enforced via `--tt-*` tokens and shared utilities
 * in `app/web-v2-appearance.css`.
 *
 * Intentional exceptions (not covered here):
 * - Story / clip / reel viewers (fixed black canvas)
 * - Achievement rarity tiers
 * - Marketing and legal pages without `data-tt-appearance`
 * - Performance share export card capture (`data-tt-share-export`)
 * - Categorical analytics swatches (`--tt-cat-*`)
 * - Destructive / danger actions (`--tt-negative`, `--tt-error`)
 * - Native iOS webview presentation branches in `messagesV2Ui.ts`
 * - Admin console (out of authenticated appearance scope)
 */

/** Page title, section headings, card titles, subsection headings, standard metrics */
export const SEMANTIC_PRIMARY_TEXT = "var(--tt-text)"

/** Field labels, metric strip labels */
export const SEMANTIC_SECONDARY_TEXT = "var(--tt-text-secondary)"

/** Descriptions and supporting copy */
export const SEMANTIC_MUTED_TEXT = "var(--tt-text-muted)"

export const SEMANTIC_POSITIVE = "var(--tt-positive)"
export const SEMANTIC_NEGATIVE = "var(--tt-negative)"

/** Tailwind-friendly class fragments for TSX (use on authenticated surfaces). */
export const TT_TEXT_PRIMARY_CLASS = "text-[color:var(--tt-text)]"
export const TT_TEXT_SECONDARY_CLASS = "text-[color:var(--tt-text-secondary)]"
export const TT_TEXT_MUTED_CLASS = "text-[color:var(--tt-text-muted)]"
export const TT_FINANCIAL_POSITIVE_CLASS = "text-[color:var(--tt-positive)]"
export const TT_FINANCIAL_NEGATIVE_CLASS = "text-[color:var(--tt-negative)]"

/** Compact P/L chip (dashboard equity badges, calendar day pills). */
export const TT_FINANCIAL_POSITIVE_PILL_CLASS =
  "text-[color:var(--tt-positive)] bg-[color:var(--tt-positive-soft)] border border-[color:color-mix(in_srgb,var(--tt-positive)_35%,transparent)]"

export const TT_FINANCIAL_NEGATIVE_PILL_CLASS =
  "text-[color:var(--tt-negative)] bg-[color:var(--tt-negative-soft)] border border-[color:color-mix(in_srgb,var(--tt-negative)_35%,transparent)]"