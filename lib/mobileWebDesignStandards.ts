/**
 * Shared mobile web layout and interaction tokens (shell viewport &lt; 1024px).
 * Native iOS patterns are the usability reference; values align with `mobileWebPageSurface`.
 */

/** Tailwind prefix for rules that apply only inside the coordinated mobile shell. */
export const MOBILE_WEB_SHELL_TW = "max-lg:" as const

/** Hide at ≥1024px (desktop sidebar shell). */
export const MOBILE_WEB_SHELL_HIDE_DESKTOP = "lg:hidden"

/** Show only at ≥1024px. */
export const MOBILE_WEB_SHELL_HIDE_MOBILE = "hidden lg:block"

/** Standard horizontal page inset (12px + safe area via CSS). */
export const MOBILE_WEB_PAGE_INSET_CLASS = "tt-mobile-web-page-inset"

/** Vertical rhythm between major sections on phone web. */
export const MOBILE_WEB_SECTION_STACK = "flex flex-col gap-4 max-lg:gap-5"

/** Default card chrome on phone web. */
export const MOBILE_WEB_CARD_PAD = "p-3 max-lg:p-4"

/** Section label (uppercase, compact). */
export const MOBILE_WEB_SECTION_LABEL =
  "text-[10px] font-semibold uppercase tracking-wide text-[color:var(--tt-text-tertiary)]"

/** Primary page title on secondary routes (in-page, when used). */
export const MOBILE_WEB_PAGE_TITLE =
  "text-lg font-semibold tracking-tight text-[color:var(--tt-text)]"

/** Prevents iOS Safari zoom on focus — apply to text inputs in mobile shell. */
export const MOBILE_WEB_INPUT_TEXT =
  "text-base max-lg:text-[16px] text-[color:var(--tt-text)]"

/** Minimum touch target for icon-only controls. */
export const MOBILE_WEB_HIT_TARGET = "tt-mobile-web-hit min-h-11 min-w-11"

/** Compact toolbar icon button (account row). */
export const MOBILE_WEB_TOOLBAR_ICON_BTN =
  "tt-mobile-web-toolbar-icon inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-text)]"

/** Full-width sticky primary action in forms. */
export const MOBILE_WEB_FORM_SUBMIT =
  "tt-mobile-web-form-submit min-h-12 w-full rounded-xl text-base font-semibold"

export const MOBILE_WEB_DESIGN = {
  pagePaddingPx: 12,
  cardPaddingPx: 12,
  controlGapPx: 8,
  sectionGapPx: 16,
  minTouchPx: 44,
  inputFontPx: 16,
  sheetMaxHeight: "min(88svh, 640px)",
} as const