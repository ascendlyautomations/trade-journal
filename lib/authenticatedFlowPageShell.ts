/**
 * Standalone authenticated flows (banned, choose-plan shell, finish-trial).
 * Appearance is applied on html[data-tt-appearance]; OG keeps the legacy gradient on the shell only.
 */

export const AUTH_FLOW_PAGE_SHELL_CLASS =
  "tt-auth-flow-page min-h-[var(--app-viewport-height,100dvh)] w-full bg-[color:var(--tt-page)] text-[color:var(--tt-text)]"

export const AUTH_FLOW_PAGE_CENTER_CLASS =
  "flex min-h-[var(--app-viewport-height,100dvh)] items-center justify-center px-4 py-12"

export const AUTH_FLOW_CARD_CLASS =
  "mx-auto w-full max-w-lg rounded-2xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] p-8 text-center shadow-[var(--tt-shadow-card,0_25px_50px_-12px_rgb(0_0_0/0.25))]"

export const AUTH_FLOW_CARD_NESTED_CLASS =
  "rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-4 text-left text-sm text-[color:var(--tt-text-secondary)]"