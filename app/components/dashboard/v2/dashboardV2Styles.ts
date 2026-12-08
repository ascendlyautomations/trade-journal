/** Shared Web V2 dashboard surface classes (semantic appearance tokens). */

export const dashV2Card =
  "rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] p-3.5 shadow-[var(--tt-shadow-card)] md:p-4"

export const dashV2BtnGhost =
  "tt-dash-v2-btn-ghost inline-flex h-[var(--tt-control-height)] shrink-0 items-center justify-center gap-1.5 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 text-[length:var(--tt-font-caption)] font-[number:var(--tt-weight-medium)] text-[color:var(--tt-text-secondary)] transition hover:bg-[color:var(--tt-surface-hover)] hover:text-[color:var(--tt-text)] disabled:cursor-not-allowed disabled:opacity-50"

/** Dashboard quick-action cards (check-in, broker). */
export const dashV2QuickActionCard =
  "tt-dash-v2-quick-action-card group flex h-[4.25rem] w-full min-w-0 items-center gap-3 rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] px-4 py-2.5 text-left shadow-[var(--tt-shadow-card)] transition hover:bg-[color:var(--tt-surface-hover)]"

export const dashV2QuickActionTitle =
  "truncate text-base font-semibold leading-tight text-[color:var(--tt-text)]"

export const dashV2QuickActionDesc =
  "line-clamp-1 text-[13px] leading-snug text-[color:var(--tt-text-secondary)]"

export const dashV2QuickActionIconWrap =
  "tt-dash-v2-quick-action-icon-wrap flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border-subtle)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-text-accent)]"

export const dashV2QuickActionChevron =
  "h-4 w-4 shrink-0 text-[color:var(--tt-text-muted)] transition group-hover:text-[color:var(--tt-text-secondary)]"

export const dashV2CardNested =
  "rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border-subtle)] bg-[color:var(--tt-surface-nested)]"

export const dashV2SectionTitle =
  "text-[length:var(--tt-font-section)] font-[number:var(--tt-weight-semibold)] uppercase tracking-wide text-[color:var(--tt-text-tertiary)]"

export const dashV2Label =
  "text-[length:var(--tt-font-caption)] text-[color:var(--tt-text-muted)]"

export const dashV2Value =
  "text-[length:var(--tt-font-body)] font-[number:var(--tt-weight-semibold)] tabular-nums text-[color:var(--tt-text)]"

export const dashV2KpiValue =
  "text-lg font-[number:var(--tt-weight-semibold)] tabular-nums text-[color:var(--tt-text)]"

export function dashV2SignedPnlClass(value: number): string {
  if (value > 0) return "text-[color:var(--tt-positive)]"
  if (value < 0) return "text-[color:var(--tt-negative)]"
  return "text-[color:var(--tt-text)]"
}