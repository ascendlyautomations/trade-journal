/** Shared toolbar ghost buttons (dashboard, trades, psychology filters). */

export const FILTER_TOOLBAR_GHOST_BUTTON_CLASS =
  "tt-dash-v2-btn-ghost inline-flex h-[34px] min-h-[34px] max-h-[34px] shrink-0 items-center justify-center gap-1.5 px-3 text-sm font-medium"

export const FILTER_TOOLBAR_GHOST_BUTTON_MOBILE_CLASS =
  `${FILTER_TOOLBAR_GHOST_BUTTON_CLASS} w-full max-md:rounded-[14px] md:w-auto`

/** Legacy filter bar chrome (dashboard pre-V2 bar layout). */
export const FILTER_BAR_LEGACY_SHELL_CLASS =
  "relative z-50 overflow-visible rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 py-2 md:gap-3 md:px-4 md:py-3"