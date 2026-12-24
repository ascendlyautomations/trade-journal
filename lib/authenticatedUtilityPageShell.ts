/**
 * Authenticated utility / submission pages (affiliate, search, feedback, etc.).
 * Pair with `tt-phase4-dark` and `utilityDesktopTheme.css` for legacy class neutralization.
 */

export const AUTH_UTILITY_PAGE_SHELL_CLASS =
  "tt-auth-utility-page min-h-[var(--app-viewport-height,100dvh)] w-full bg-[color:var(--tt-page)] text-[color:var(--tt-text)]"

/** Presentation layer scope for authenticated utility / submission routes (Phase D). */
export const authUtilityPresentationRootProps = {
  "data-tt-auth-utility-v2": "",
  "data-tt-presentation-root": "",
  "data-tt-presentation-migrated": "",
} as const

export const AUTH_UTILITY_PAGE_PAD_CLASS = "px-4 py-8 md:px-6"

export const AUTH_UTILITY_CARD_CLASS =
  "tt-auth-utility-card rounded-2xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] p-4 shadow-[var(--tt-shadow-card,none)] md:p-6"

export const AUTH_UTILITY_CARD_NESTED_CLASS =
  "rounded-2xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-5 backdrop-blur-none md:p-6"

export const AUTH_UTILITY_INPUT_CLASS =
  "w-full rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-4 py-3 text-sm text-[color:var(--tt-text)] placeholder:text-[color:var(--tt-text-muted)] focus:outline-none focus:ring-2 focus:ring-[color:var(--tt-ring)]"

export const AUTH_UTILITY_LABEL_CLASS =
  "mb-2 block text-sm text-[color:var(--tt-text-secondary)]"

export const AUTH_UTILITY_MUTED_TEXT_CLASS = "text-[color:var(--tt-text-muted)]"

export const AUTH_UTILITY_LINK_CLASS =
  "font-medium text-[color:var(--tt-accent)] transition hover:text-[color:var(--tt-accent-hover)]"

export const AUTH_UTILITY_GHOST_BUTTON_CLASS =
  "rounded-lg bg-[color:var(--tt-surface-hover)] px-3 py-2 text-sm font-medium text-[color:var(--tt-text)] transition hover:bg-[color:var(--tt-surface-nested)] disabled:cursor-not-allowed disabled:opacity-40"

export const AUTH_UTILITY_MONO_INPUT_CLASS =
  "min-w-0 flex-1 rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 py-2.5 font-mono text-sm text-[color:var(--tt-text-secondary)]"

export const AUTH_UTILITY_TITLE_CLASS =
  "text-2xl font-bold text-[color:var(--tt-accent)] sm:text-3xl"

export const AUTH_UTILITY_TITLE_COMPACT_CLASS =
  "text-2xl font-semibold text-[color:var(--tt-accent)]"

export const AUTH_UTILITY_SECTION_LABEL_CLASS =
  "text-sm font-semibold uppercase tracking-wide text-[color:var(--tt-accent)]"

export const AUTH_UTILITY_BODY_CLASS = "text-sm text-[color:var(--tt-text-secondary)]"

export const AUTH_UTILITY_EMPHASIS_CLASS = "font-semibold text-[color:var(--tt-text)]"

export const AUTH_UTILITY_POSITIVE_CLASS = "text-[color:var(--tt-positive)]"

export const AUTH_UTILITY_NEGATIVE_CLASS = "text-[color:var(--tt-danger)]"

export const AUTH_UTILITY_PRIMARY_BUTTON_CLASS =
  "rounded-xl bg-[color:var(--tt-accent)] px-5 py-2.5 text-sm font-semibold text-[color:var(--tt-on-accent)] transition hover:bg-[color:var(--tt-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-[color:var(--tt-accent)]"

export const AUTH_UTILITY_LINK_UNDERLINE_CLASS = `${AUTH_UTILITY_LINK_CLASS} underline`