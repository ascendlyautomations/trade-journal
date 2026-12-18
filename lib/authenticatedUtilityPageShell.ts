/**
 * Authenticated utility / submission pages (affiliate, search, feedback, etc.).
 * Pair with `tt-phase4-dark` and `utilityDesktopTheme.css` for legacy class neutralization.
 */

export const AUTH_UTILITY_PAGE_SHELL_CLASS =
  "tt-auth-utility-page min-h-[var(--app-viewport-height,100dvh)] w-full bg-[color:var(--tt-page)] text-[color:var(--tt-text)]"

export const AUTH_UTILITY_PAGE_PAD_CLASS = "px-4 py-8 md:px-6"

export const AUTH_UTILITY_CARD_CLASS =
  "rounded-2xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] p-5 shadow-[var(--tt-shadow-card,none)] md:p-8"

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