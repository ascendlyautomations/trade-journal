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