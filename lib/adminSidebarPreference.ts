export const ADMIN_SIDEBAR_COLLAPSED_KEY = "tt-admin-sidebar-collapsed"

function readCollapsed(): boolean {
  if (typeof window === "undefined") return false
  try {
    return window.localStorage.getItem(ADMIN_SIDEBAR_COLLAPSED_KEY) === "1"
  } catch {
    return false
  }
}

const listeners = new Set<() => void>()

function notify() {
  for (const l of listeners) l()
}

export function subscribeAdminSidebarCollapsed(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getAdminSidebarCollapsedSnapshot(): boolean {
  return readCollapsed()
}

export function getAdminSidebarCollapsedServerSnapshot(): boolean {
  return false
}

export function setAdminSidebarCollapsed(collapsed: boolean): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(ADMIN_SIDEBAR_COLLAPSED_KEY, collapsed ? "1" : "0")
  } catch {
    return
  }
  notify()
  window.dispatchEvent(new Event("tt-admin-sidebar-change"))
}