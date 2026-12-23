import {
  READABLE_FIELD_LABEL_CLASS,
  READABLE_HELPER_CLASS,
  READABLE_LABEL_CLASS,
  READABLE_PLACEHOLDER_CLASS,
  READABLE_SECTION_TITLE_CLASS,
} from "@/lib/readableTextStyles"

/** Shared field label styling for trade entry forms (Prop Firm / Explore hierarchy). */
export const TRADE_FIELD_LABEL_CLASS = `block ${READABLE_FIELD_LABEL_CLASS} mb-1`

/** Helper / hint under a trade form field. */
export const TRADE_FIELD_HELPER_CLASS = `mt-1 text-xs ${READABLE_HELPER_CLASS}`

/**
 * Semantic control surface for Add / Edit Trade (Light, Dark, TradeTraxs OG).
 * Paired with `tradeEntryV2Canvas.css` under `[data-tt-trade-entry-v2]`.
 */
const TRADE_ENTRY_V2_FIELD_SURFACE = [
  "border border-[color:var(--tt-border)]",
  "bg-[color:var(--tt-surface-raised)]",
  "text-[color:var(--tt-text)]",
  "placeholder:text-[color:var(--tt-text-placeholder)]",
  "transition-colors",
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tt-ring)]",
].join(" ")

/** Dark-surface input value + placeholder (legacy readable utilities; canvas remaps in V2). */
export const TRADE_FIELD_INPUT_TEXT_CLASS = `text-[color:var(--tt-text)] ${READABLE_PLACEHOLDER_CLASS}`

/**
 * Standard Add Trade text/number control.
 * Use for Symbol, Strategy, RR, Points, Contracts, etc.
 */
export const TRADE_FIELD_CONTROL_CLASS = `w-full min-h-[var(--tt-control-height)] p-2 rounded-[var(--tt-radius-md)] ${TRADE_ENTRY_V2_FIELD_SURFACE}`

/** Larger-pad control (psychology / custom timeframe on lg). */
export const TRADE_FIELD_CONTROL_LG_CLASS = `w-full min-h-[var(--tt-control-height)] p-2 lg:p-2.5 rounded-[var(--tt-radius-md)] ${TRADE_ENTRY_V2_FIELD_SURFACE}`

/** Currency fields ($ prefix + focus ring). */
export const TRADE_FIELD_CURRENCY_CONTROL_CLASS = `w-full pl-8 pr-3 py-2 rounded-[var(--tt-radius-md)] ${TRADE_ENTRY_V2_FIELD_SURFACE}`

/** Compact textarea (confluences / psychology notes). */
export const TRADE_FIELD_TEXTAREA_CLASS = `w-full p-2 lg:p-2.5 h-20 lg:h-24 rounded-[var(--tt-radius-md)] ${TRADE_ENTRY_V2_FIELD_SURFACE}`

/** Public description — slightly taller; same surface as other fields. */
export const TRADE_FIELD_PUBLIC_NOTES_CLASS = `w-full p-2 lg:p-2.5 rounded-[var(--tt-radius-md)] min-h-[80px] lg:min-h-[96px] ${TRADE_ENTRY_V2_FIELD_SURFACE}`

/** Column section title (Trade / Execution / Psychology). */
export const TRADE_FIELD_SECTION_TITLE_CLASS = `mb-2 text-sm ${READABLE_SECTION_TITLE_CLASS}`

/** Checkbox / inline secondary labels on the form. */
export const TRADE_FIELD_CHECKBOX_LABEL_CLASS = `flex cursor-pointer items-center gap-2 text-sm font-medium text-[color:var(--tt-text)]`

/** Trade entry checkboxes — accent + surface from tradeEntryV2Canvas.css */
export const TRADE_FIELD_CHECKBOX_INPUT_CLASS = "tt-trade-entry-v2-checkbox shrink-0"

/** Optional attachment labels (screenshot, reel) — identical typography and spacing. */
export const TRADE_OPTIONAL_ATTACHMENT_LABEL_CLASS = TRADE_FIELD_LABEL_CLASS

/** Full Input Trade — compact screenshot/reel click + drag upload zones. */
export const TRADE_FULL_INPUT_MEDIA_UPLOAD_CLASS =
  `tt-trade-entry-v2-media-upload mt-2 h-16 w-full flex cursor-pointer items-center justify-center rounded-[var(--tt-radius-md)] border border-dashed border-[color:var(--tt-border-strong)] bg-[color:var(--tt-surface-raised)] px-3 py-2 text-sm text-[color:var(--tt-text-muted)] transition hover:bg-[color:var(--tt-surface-hover)] hover:text-[color:var(--tt-text)] disabled:cursor-not-allowed disabled:opacity-50`

/**
 * Quick Trade modal field chrome — same readable text/placeholder as Add Trade.
 * Keeps Quick Trade height / focus ring; does not change layout.
 */
export const QUICK_TRADE_INPUT_CLASS = `h-12 w-full rounded-lg border border-white/15 bg-[#0a1329] px-3 text-base outline-none transition focus:border-blue-400/60 focus:ring-2 focus:ring-blue-500/20 ${TRADE_FIELD_INPUT_TEXT_CLASS}`

/** Quick Trade labels — Prop Firm label contrast with slight weight. */
export const QUICK_TRADE_LABEL_CLASS = `block text-xs font-medium ${READABLE_LABEL_CLASS}`

/** Required-field asterisk on trade entry forms. */
export const TRADE_ENTRY_REQUIRED_MARK_CLASS = "tt-trade-entry-required font-semibold"

/** Trade entry toolbar account trigger (paired with `tradeEntryV2Canvas.css`). */
export const TRADE_ENTRY_V2_ACCOUNT_TRIGGER_CLASS =
  "tt-trade-entry-v2-account-trigger flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] px-2.5 text-left text-sm font-medium text-[color:var(--tt-text)] transition-colors hover:bg-[color:var(--tt-surface-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tt-ring)] md:min-w-[20rem] md:w-[20rem] md:shrink-0"

/** Trade entry compact CustomSelect trigger. */
export const TRADE_ENTRY_V2_SELECT_TRIGGER_CLASS =
  "tt-trade-entry-v2-select-trigger flex w-full min-w-0 cursor-pointer items-center justify-between rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-2 text-left text-sm text-[color:var(--tt-text)] transition-colors hover:bg-[color:var(--tt-surface-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--tt-ring)] lg:p-2.5"

export const TRADE_ENTRY_V2_PORTAL_MENU_CLASS = "tt-trade-entry-v2-portaled-menu"

/** Share Publicly row — same raised field surface as inputs. */
export const TRADE_ENTRY_V2_SHARE_PANEL_CLASS =
  "tt-trade-entry-v2-share-panel flex items-center justify-between rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-3"