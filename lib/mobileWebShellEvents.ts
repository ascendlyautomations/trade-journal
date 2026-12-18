/** Dispatched from in-page toolbars when the global navbar is hidden. */
export const MOBILE_WEB_OPEN_HAMBURGER_EVENT = "tt-mobile-web-open-hamburger"

export function openMobileWebHamburgerMenu() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(MOBILE_WEB_OPEN_HAMBURGER_EVENT))
}