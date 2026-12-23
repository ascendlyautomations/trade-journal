/** Compact toggle chips on trade entry / screenshot tooling (appearance-agnostic). */

export const TRADE_FORM_CHIP_BASE =
  "rounded-lg border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 py-1.5 text-xs font-medium text-[color:var(--tt-text-secondary)] transition hover:bg-[color:var(--tt-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"

export const TRADE_FORM_CHIP_SELECTED =
  "rounded-lg border border-[color:var(--tt-accent)] bg-[color:var(--tt-selected)] px-3 py-1.5 text-xs font-medium text-[color:var(--tt-text)] disabled:cursor-not-allowed disabled:opacity-40"

export const TRADE_FORM_CHIP_DANGER = `${TRADE_FORM_CHIP_BASE} text-[color:var(--tt-negative)] hover:bg-[color:var(--tt-negative-soft)]`

export const TRADE_FORM_SETTINGS_PANEL_CLASS =
  "rounded-lg border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-3 space-y-2"

export const TRADE_FORM_SETTINGS_ROW_CLASS =
  "relative rounded-lg border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] p-3"