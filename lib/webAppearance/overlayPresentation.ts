/**
 * Semantic overlay chrome for portaled dialogs, sheets, and popovers.
 * Paired with `app/overlayPresentationCanvas.css` (html[data-tt-appearance]).
 */

export const OVERLAY_SHEET_BACKDROP_CLASS =
  "tt-pres-overlay-backdrop fixed inset-0 z-[10050] flex items-end justify-center"

export const OVERLAY_MODAL_CENTER_CLASS =
  "tt-pres-overlay-backdrop fixed inset-0 z-[10050] flex items-center justify-center p-4 pt-[max(1rem,var(--safe-area-top))] pb-[max(1rem,var(--safe-area-bottom))]"

export const OVERLAY_BACKDROP_SCRIM_CLASS = "tt-pres-overlay-scrim absolute inset-0 ui-theme-backdrop"

export const OVERLAY_PANEL_CLASS =
  "tt-pres-overlay-panel relative w-full max-w-md rounded-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-6 text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)]"

export const OVERLAY_SHEET_PANEL_CLASS =
  "tt-pres-overlay-sheet relative z-10 flex max-h-[min(88svh,640px)] w-full flex-col overflow-hidden rounded-t-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] border-b-0 bg-[color:var(--tt-surface-raised)] text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)] pb-[var(--safe-area-bottom)]"

export const OVERLAY_POPOVER_PANEL_CLASS =
  "tt-pres-overlay-popover absolute z-[100] mt-2 max-h-[min(85vh,36rem)] w-[min(22.5rem,calc(100vw-1.5rem))] overflow-y-auto rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-4 shadow-[var(--tt-shadow-elevated)]"

export const OVERLAY_SECTION_LABEL_CLASS =
  "mb-2 text-sm text-[color:var(--tt-text-secondary)]"

export const OVERLAY_PANEL_TITLE_CLASS =
  "text-lg font-semibold text-[color:var(--tt-text)]"

export const OVERLAY_SHEET_TITLE_CLASS =
  "text-base font-semibold text-[color:var(--tt-text)]"

export const OVERLAY_OPTION_GRID_CLASS = "mb-4 grid grid-cols-2 gap-3"

export const OVERLAY_OPTION_BUTTON_BASE =
  "tt-pres-overlay-option rounded-[var(--tt-radius-md)] px-3 py-2.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tt-ring)]"

export const OVERLAY_OPTION_BUTTON_SELECTED = "tt-pres-overlay-option--selected"

export const OVERLAY_DATE_FIELD_CLASS =
  "tt-pres-overlay-date-field tt-date-field h-11 w-full min-w-0 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border-strong)] bg-[color:var(--tt-surface-nested)] transition-colors focus-within:ring-2 focus-within:ring-[color:var(--tt-ring)]"

export const OVERLAY_LINK_CANCEL_CLASS =
  "mt-4 w-full text-sm text-[color:var(--tt-text-muted)] transition hover:text-[color:var(--tt-text)]"

export const OVERLAY_SHEET_HEADER_BORDER =
  "flex shrink-0 items-center justify-between border-b border-[color:var(--tt-border)] px-4 py-3"

export const OVERLAY_SHEET_HANDLE_CLASS =
  "mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-[color:var(--tt-border-strong)]"

/** Text fields, textareas, and selects inside portaled overlays. */
export const OVERLAY_FIELD_INPUT_CLASS =
  "tt-pres-overlay-field w-full rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border-strong)] bg-[color:var(--tt-surface-nested)] p-2.5 text-sm text-[color:var(--tt-text)] placeholder:text-[color:var(--tt-text-muted)] transition focus:border-[color:var(--tt-accent)] focus:outline-none focus:ring-2 focus:ring-[color:var(--tt-ring)] disabled:cursor-not-allowed disabled:opacity-55"

export const OVERLAY_FIELD_SELECT_TRIGGER_CLASS =
  "tt-pres-overlay-field flex h-10 w-full min-w-0 cursor-pointer items-center justify-between rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border-strong)] bg-[color:var(--tt-surface-nested)] px-2.5 text-left text-sm font-medium leading-none text-[color:var(--tt-text)] transition-colors hover:bg-[color:var(--tt-surface-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tt-ring)]"

export const OVERLAY_DROPDOWN_MENU_CLASS =
  "tt-pres-overlay-popover fixed z-[10070] min-w-[10.5rem] max-h-60 overflow-y-auto rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] py-1 shadow-[var(--tt-shadow-elevated)]"

export const OVERLAY_ANCHORED_MENU_CLASS =
  "tt-pres-overlay-popover absolute right-0 top-full z-[120] mt-1 w-44 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-1.5 shadow-[var(--tt-shadow-elevated)]"

export const OVERLAY_PANEL_COMPACT_CLASS =
  "tt-pres-overlay-panel relative w-[min(100%,20rem)] rounded-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-6 text-center text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)]"

export const OVERLAY_PANEL_SCROLL_CLASS =
  "tt-pres-overlay-panel max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-4 text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)] sm:p-5"

export const OVERLAY_PANEL_LG_CLASS =
  "tt-pres-overlay-panel relative flex max-h-[min(90dvh,780px)] w-full max-w-3xl flex-col overflow-hidden rounded-t-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)] sm:rounded-[var(--tt-radius-xl)]"

export const OVERLAY_SHEET_BOTTOM_CLASS =
  "tt-pres-overlay-sheet absolute inset-x-0 bottom-0 max-h-[min(85vh,560px)] overflow-hidden rounded-t-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] border-b-0 bg-[color:var(--tt-surface-raised)] text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)] pb-[var(--safe-area-bottom)]"

export const OVERLAY_SHEET_BOTTOM_WIDE_CLASS =
  "tt-pres-overlay-sheet absolute inset-x-0 bottom-0 max-h-[min(85vh,520px)] overflow-hidden rounded-t-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] border-b-0 bg-[color:var(--tt-surface-raised)] text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)]"

export const OVERLAY_BODY_TEXT_SECONDARY =
  "text-sm leading-relaxed text-[color:var(--tt-text-secondary)]"

export const OVERLAY_TITLE_MUTED_CLASS =
  "text-lg font-semibold leading-snug text-[color:var(--tt-text)]"