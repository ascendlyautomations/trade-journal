"use client"

import { useCallback, useSyncExternalStore } from "react"
import {
  getAdminSidebarCollapsedServerSnapshot,
  getAdminSidebarCollapsedSnapshot,
  setAdminSidebarCollapsed,
  subscribeAdminSidebarCollapsed,
} from "@/lib/adminSidebarPreference"

export function useAdminSidebarCollapsed() {
  const collapsed = useSyncExternalStore(
    subscribeAdminSidebarCollapsed,
    getAdminSidebarCollapsedSnapshot,
    getAdminSidebarCollapsedServerSnapshot
  )

  const toggle = useCallback(() => {
    setAdminSidebarCollapsed(!getAdminSidebarCollapsedSnapshot())
  }, [])

  const setCollapsed = useCallback((next: boolean) => {
    setAdminSidebarCollapsed(next)
  }, [])

  return { collapsed, toggle, setCollapsed }
}