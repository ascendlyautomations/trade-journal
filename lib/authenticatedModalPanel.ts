/**
 * Authenticated modal panels — use on user-facing modals instead of hardcoded glass/hex backgrounds.
 * Pair with `tt-auth-modal-panel` for OG gradient via authenticatedAppearance.css.
 */

export const AUTH_MODAL_PANEL_BASE_CLASS =
  "tt-pres-overlay-panel tt-auth-modal-panel rounded-2xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] text-[color:var(--tt-text)] shadow-[var(--tt-shadow-modal,0_25px_50px_-12px_rgb(0_0_0/0.35))]"

export { OVERLAY_FIELD_INPUT_CLASS as AUTH_MODAL_FIELD_INPUT_CLASS } from "./webAppearance/overlayPresentation.ts"