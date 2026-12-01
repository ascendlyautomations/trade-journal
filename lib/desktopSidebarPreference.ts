export const DESKTOP_SIDEBAR_COLLAPSED_KEY = "tt-desktop-sidebar-collapsed"

function readCollapsed(): boolean {
  if (typeof window === "undefined") return false
  try {
    return window.localStorage.getItem(DESKTOP_SIDEBAR_COLLAPSED_KEY) === "1"
  } catch {
    return false
  }
}

const listeners = new Set<() => void>()

function notify() {
  for (const l of listeners) l()
}

export function subscribeDesktopSidebarCollapsed(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getDesktopSidebarCollapsedSnapshot(): boolean {
  return readCollapsed()
}

export function getDesktopSidebarCollapsedServerSnapshot(): boolean {
  return false
}

export function setDesktopSidebarCollapsed(collapsed: boolean): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(DESKTOP_SIDEBAR_COLLAPSED_KEY, collapsed ? "1" : "0")
  } catch {
    return
  }
  notify()
  window.dispatchEvent(new Event("tt-desktop-sidebar-change"))
}