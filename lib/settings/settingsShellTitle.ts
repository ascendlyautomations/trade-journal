import type { SettingsTabId } from "@/lib/settings/settingsHash"
import { settingsGlobalHeaderTitleForTab } from "@/lib/settings/settingsNavConfig"

const listeners = new Set<() => void>()
let currentTitle: string | null = null

export function getSettingsShellTitle(): string | null {
  return currentTitle
}

export function setSettingsShellTitleFromTab(tab: SettingsTabId | null) {
  const next = tab ? settingsGlobalHeaderTitleForTab(tab) : null
  if (next === currentTitle) return
  currentTitle = next
  listeners.forEach((listener) => listener())
}

export function subscribeSettingsShellTitle(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const MOBILE_WEB_SETTINGS_SECTION_BACK_EVENT =
  "tt-mobile-web-settings-section-back"

/** Phone web: close the settings drill-in panel (navbar back). Returns true if handled. */
export function emitMobileWebSettingsSectionBack(): boolean {
  if (typeof window === "undefined") return false
  if (!getSettingsShellTitle()) return false
  window.dispatchEvent(new Event(MOBILE_WEB_SETTINGS_SECTION_BACK_EVENT))
  return true
}