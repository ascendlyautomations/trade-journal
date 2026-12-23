/** Shared vertical spacing for account dropdown menus (filter bar + picker). */

const DROPDOWN_TEXT = "text-[color:var(--tt-text)]"
const DROPDOWN_MUTED = "text-[color:var(--tt-text-muted)]"
const DROPDOWN_LINK = "text-[color:var(--tt-text-link,var(--tt-accent))]"
const DROPDOWN_HOVER_ROW = "hover:bg-[color:var(--tt-surface-hover)]"
const DROPDOWN_BORDER_SURFACE =
  "border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] shadow-lg"
const DROPDOWN_FOCUS =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tt-ring)]"

export const ACCOUNT_DROPDOWN_ROW_HEIGHT_CLASS =
  "tt-mobile-web-hit-y flex min-h-9 items-center"

export const ACCOUNT_DROPDOWN_ROW_TEXT_CLASS =
  "min-w-0 flex-1 truncate whitespace-nowrap"

export const ACCOUNT_DROPDOWN_ITEM_CLASS =
  `${ACCOUNT_DROPDOWN_ROW_HEIGHT_CLASS} cursor-pointer px-3 py-2 text-sm ${DROPDOWN_TEXT} ${DROPDOWN_HOVER_ROW}`

/** View-only rows — same base chrome as active; label parts carry the badge color. */
export const ACCOUNT_DROPDOWN_VIEW_ONLY_ITEM_CLASS =
  `${ACCOUNT_DROPDOWN_ROW_HEIGHT_CLASS} cursor-pointer px-3 py-2 text-sm ${DROPDOWN_TEXT} ${DROPDOWN_HOVER_ROW}`

export const ACCOUNT_DROPDOWN_DIVIDER_CLASS =
  "pointer-events-none select-none px-3 py-1"

export const ACCOUNT_DROPDOWN_MANAGE_CLASS =
  `${ACCOUNT_DROPDOWN_ROW_HEIGHT_CLASS} cursor-pointer px-3 py-2 text-sm ${DROPDOWN_TEXT} ${DROPDOWN_HOVER_ROW}`

/** Accent action row — Copy Trading entry only. */
export const ACCOUNT_DROPDOWN_ACTION_CLASS =
  `${ACCOUNT_DROPDOWN_ROW_HEIGHT_CLASS} cursor-pointer px-3 py-2 text-sm ${DROPDOWN_LINK} ${DROPDOWN_HOVER_ROW}`

/** Desktop width for trigger + menu (dashboard, trades, input trade, quick trade). */
export const ACCOUNT_DROPDOWN_DESKTOP_WIDTH_CLASS =
  "md:min-w-[24rem] md:w-[24rem] md:shrink-0"

/** Dashboard filter bar only — wider for long account names + masked tails. */
export const ACCOUNT_DROPDOWN_DASHBOARD_DESKTOP_WIDTH_CLASS =
  "md:min-w-[28rem] md:w-[28rem] md:shrink-0"

export const ACCOUNT_DROPDOWN_PANEL_CLASS =
  `absolute z-[110] mt-1 max-h-60 w-full max-md:w-max max-md:min-w-full max-md:max-w-[calc(100vw-1.5rem)] overflow-x-hidden overflow-y-auto rounded-lg ${DROPDOWN_BORDER_SURFACE}`

/** Closed trigger — Input Trade / Quick Trade / submission surfaces. */
export const ACCOUNT_DROPDOWN_TRIGGER_CLASS =
  `flex w-full min-w-0 cursor-pointer items-center justify-between rounded-lg border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-2.5 text-left text-sm ${DROPDOWN_TEXT} transition-colors hover:bg-[color:var(--tt-surface-hover)] ${DROPDOWN_FOCUS} ${ACCOUNT_DROPDOWN_DESKTOP_WIDTH_CLASS}`

/** Filter-bar trigger — dashboard / trades. */
export const ACCOUNT_DROPDOWN_FILTER_TRIGGER_CLASS =
  `tt-mobile-web-hit-y flex w-full min-w-0 cursor-pointer items-center justify-between h-[34px] rounded-md border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 py-1 text-left text-sm ${DROPDOWN_TEXT} hover:bg-[color:var(--tt-surface-hover)] ${DROPDOWN_FOCUS} ${ACCOUNT_DROPDOWN_DESKTOP_WIDTH_CLASS}`

/** Outer wrapper for filter-mode picker in TradeFilterBar. */
export const ACCOUNT_DROPDOWN_FILTER_WRAPPER_CLASS =
  `w-full md:w-auto ${ACCOUNT_DROPDOWN_DESKTOP_WIDTH_CLASS}`

export const ACCOUNT_DROPDOWN_DASHBOARD_FILTER_TRIGGER_CLASS =
  `tt-mobile-web-hit-y flex w-full min-w-0 cursor-pointer items-center justify-between h-[34px] rounded-md border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 py-1 text-left text-sm ${DROPDOWN_TEXT} hover:bg-[color:var(--tt-surface-hover)] ${DROPDOWN_FOCUS} ${ACCOUNT_DROPDOWN_DASHBOARD_DESKTOP_WIDTH_CLASS}`

export const ACCOUNT_DROPDOWN_DASHBOARD_FILTER_WRAPPER_CLASS =
  `w-full md:w-auto ${ACCOUNT_DROPDOWN_DASHBOARD_DESKTOP_WIDTH_CLASS}`

/** Dashboard V2 toolbar — content-sized; parent sets width (no 23rem lock). */
export const ACCOUNT_DROPDOWN_V2_FILTER_WRAPPER_CLASS = "w-full min-w-0 max-w-full"

/**
 * Shared V2 toolbar account column (~220–260px desktop). Apply on the wrapper around
 * filter-mode TradeAccountPicker. Calendar overrides flex growth in calendarV2Canvas.css.
 */
export const ACCOUNT_DROPDOWN_V2_TOOLBAR_ACCOUNT_SLOT_CLASS =
  "tt-v2-toolbar-account-slot min-w-0 w-full max-w-full shrink-0"

export const ACCOUNT_DROPDOWN_V2_FILTER_TRIGGER_CLASS =
  "tt-dash-v2-toolbar-trigger flex h-[var(--tt-control-height)] w-full min-w-0 max-h-[var(--tt-control-height)] cursor-pointer items-center justify-between gap-1.5 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-2.5 text-left text-[length:var(--tt-font-caption)] font-[number:var(--tt-weight-medium)] text-[color:var(--tt-text)] hover:bg-[color:var(--tt-surface-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tt-ring)]"

/** Outer wrapper for submission-mode picker (Input Trade, Quick Trade, /app). */
export const ACCOUNT_DROPDOWN_SUBMISSION_WRAPPER_CLASS =
  `w-full ${ACCOUNT_DROPDOWN_DESKTOP_WIDTH_CLASS}`

/** @deprecated Prefer ACCOUNT_DROPDOWN_FILTER_TRIGGER_CLASS */
export const ACCOUNT_DROPDOWN_TRIGGER_COMPACT_CLASS =
  ACCOUNT_DROPDOWN_FILTER_TRIGGER_CLASS

/**
 * Portaled menu shell — CustomSelect and other fixed-position menus.
 * Must sit above ScrollableModalShell (z-10050) / FeedbackModal (z-10060);
 * same layer as DropdownMenu (see modalLayout stacking notes).
 */
export const ACCOUNT_DROPDOWN_PORTAL_MENU_CLASS =
  `fixed z-[10070] max-h-60 overflow-x-hidden overflow-y-auto rounded-lg ${DROPDOWN_BORDER_SURFACE}`

export const ACCOUNT_DROPDOWN_OPTION_CLASS =
  `w-full px-3 py-2 text-left text-sm ${DROPDOWN_TEXT} focus:outline-none ${DROPDOWN_HOVER_ROW}`

export const ACCOUNT_DROPDOWN_OPTION_SELECTED_CLASS =
  "bg-[color:var(--tt-selected)] font-medium"

/**
 * Cross-browser form selects (CustomSelect). Same closed-state chrome as native
 * fields, without account-picker desktop width. Prefer these over raw <select>
 * so Safari does not apply OS-native control chrome.
 */
export const SELECT_TRIGGER_CLASS =
  `flex w-full min-w-0 cursor-pointer items-center justify-between rounded-lg border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-2.5 text-left text-sm ${DROPDOWN_TEXT} transition-colors hover:bg-[color:var(--tt-surface-hover)] ${DROPDOWN_FOCUS}`

/** Compact pad — matches InputTradeForm / QuickTrade modal field height. */
export const SELECT_TRIGGER_COMPACT_CLASS =
  `flex w-full min-w-0 cursor-pointer items-center justify-between rounded border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-2 text-left text-sm ${DROPDOWN_TEXT} transition-colors hover:bg-[color:var(--tt-surface-hover)] ${DROPDOWN_FOCUS} lg:rounded-lg lg:p-2.5`

/** Filter-bar / toolbar selects — fixed 34px height, no forced desktop width. */
export const SELECT_FILTER_TRIGGER_CLASS =
  `tt-mobile-web-hit-y flex h-[34px] w-full min-w-0 cursor-pointer items-center justify-between rounded-md border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 py-1 text-left text-sm ${DROPDOWN_TEXT} hover:bg-[color:var(--tt-surface-hover)] ${DROPDOWN_FOCUS} md:w-auto md:shrink-0`

/** Admin / toolbar inline filters. */
export const SELECT_INLINE_TRIGGER_CLASS =
  `flex h-[34px] w-full min-w-0 cursor-pointer items-center justify-between rounded-md border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 py-1.5 text-left text-sm ${DROPDOWN_TEXT} hover:bg-[color:var(--tt-surface-hover)] ${DROPDOWN_FOCUS}`

/** Create-account modal selects (positive semantic focus ring). */
export const SELECT_MODAL_TRIGGER_CLASS =
  `mt-1 flex w-full min-w-0 cursor-pointer items-center justify-between rounded-lg border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-2.5 text-left text-sm ${DROPDOWN_TEXT} focus:border-[color:var(--tt-border-strong)] focus:outline-none focus:ring-1 focus:ring-[color:var(--tt-ring)]`

export const SELECT_MENU_CLASS = ACCOUNT_DROPDOWN_PORTAL_MENU_CLASS