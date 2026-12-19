/** Phone-web hamburger menu — single toggle bus for Navbar + compact toolbars. */
export const MOBILE_WEB_TOGGLE_HAMBURGER_EVENT = "tt-mobile-web-toggle-hamburger"

export type MobileWebHamburgerToggleDetail = {
  open?: boolean
}

export function toggleMobileWebHamburgerMenu(
  detail: MobileWebHamburgerToggleDetail = {}
) {
  if (typeof window === "undefined") return
  window.dispatchEvent(
    new CustomEvent(MOBILE_WEB_TOGGLE_HAMBURGER_EVENT, { detail })
  )
}

/** @deprecated Use toggleMobileWebHamburgerMenu({ open: true }) */
export const MOBILE_WEB_OPEN_HAMBURGER_EVENT = MOBILE_WEB_TOGGLE_HAMBURGER_EVENT

export function openMobileWebHamburgerMenu() {
  toggleMobileWebHamburgerMenu({ open: true })
}

export function closeMobileWebHamburgerMenu() {
  toggleMobileWebHamburgerMenu({ open: false })
}