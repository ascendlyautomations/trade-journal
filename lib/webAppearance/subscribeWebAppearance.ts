import {
  DEFAULT_WEB_APPEARANCE,
  parseWebAppearance,
  WEB_APPEARANCE_CHANGE_EVENT,
  type WebAppearance,
} from "../webAppearance.ts"

/** Active `html[data-tt-appearance]` when the authenticated shell applies themes. */
export function readActiveWebAppearance(): WebAppearance {
  if (typeof document === "undefined") return DEFAULT_WEB_APPEARANCE
  const attr = document.documentElement.getAttribute("data-tt-appearance")
  if (attr) return parseWebAppearance(attr)
  return DEFAULT_WEB_APPEARANCE
}

export function subscribeActiveWebAppearance(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {}
  window.addEventListener(WEB_APPEARANCE_CHANGE_EVENT, onStoreChange)
  return () => window.removeEventListener(WEB_APPEARANCE_CHANGE_EVENT, onStoreChange)
}