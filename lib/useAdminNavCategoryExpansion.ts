"use client"

import { useCallback, useEffect, useSyncExternalStore } from "react"
import {
  getAdminNavExpansionClientSnapshot,
  getAdminNavExpansionServerSnapshot,
  isAdminNavCategoryOpen,
  subscribeAdminNavCategoryExpansion,
  syncAdminNavExpansionForPathname,
  toggleAdminNavCategoryExpanded,
} from "@/lib/adminNavCategoryExpansion"

export function useAdminNavCategoryExpansion(pathname: string) {
  const expanded = useSyncExternalStore(
    subscribeAdminNavCategoryExpansion,
    () => getAdminNavExpansionClientSnapshot(pathname),
    () => getAdminNavExpansionServerSnapshot(pathname)
  )

  useEffect(() => {
    syncAdminNavExpansionForPathname(pathname)
  }, [pathname])

  const isOpen = useCallback(
    (categoryId: string) => isAdminNavCategoryOpen(pathname, categoryId, expanded),
    [expanded, pathname]
  )

  const toggle = useCallback(
    (categoryId: string) => {
      toggleAdminNavCategoryExpanded(pathname, categoryId)
    },
    [pathname]
  )

  return { isOpen, toggle }
}