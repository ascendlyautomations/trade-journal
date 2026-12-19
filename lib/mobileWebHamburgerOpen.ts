const listeners = new Set<() => void>()

let hamburgerOpen = false

export function getMobileWebHamburgerOpen(): boolean {
  return hamburgerOpen
}

export function publishMobileWebHamburgerOpen(open: boolean): void {
  if (hamburgerOpen === open) return
  hamburgerOpen = open
  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle(
      "tt-mobile-web-hamburger-open",
      open
    )
  }
  for (const listener of listeners) {
    listener()
  }
}

export function subscribeMobileWebHamburgerOpen(listener: () => void): () => void {
  listeners.add(listener)
  listener()
  return () => {
    listeners.delete(listener)
  }
}

export function resetMobileWebHamburgerOpenForTests(): void {
  hamburgerOpen = false
}