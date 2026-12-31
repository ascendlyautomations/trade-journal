"use client"

import { useCallback, useEffect, useState } from "react"
import {
  ADMIN_NAV_CATEGORIES,
  adminNavItemIsActive,
} from "@/lib/adminNavConfig"

const STORAGE_KEY = "tt-admin-nav-expanded-categories"

function readStored(): Set<string> {
  if (typeof window === "undefined") return new Set()
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((v) => typeof v === "string"))
  } catch {
    return new Set()
  }
}

function persist(ids: Set<string>) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]))
  } catch {
    /* ignore */
  }
}

export function useAdminNavCategoryExpansion(pathname: string) {
  const [expanded, setExpanded] = useState<Set<string>>(readStored)

  useEffect(() => {
    setExpanded((prev) => {
      const next = new Set(prev)
      for (const category of ADMIN_NAV_CATEGORIES) {
        const active = category.items.some((item) => adminNavItemIsActive(pathname, item))
        if (active) next.add(category.id)
      }
      persist(next)
      return next
    })
  }, [pathname])

  const isOpen = useCallback((categoryId: string) => expanded.has(categoryId), [expanded])

  const toggle = useCallback((categoryId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(categoryId)) next.delete(categoryId)
      else next.add(categoryId)
      persist(next)
      return next
    })
  }, [])

  return { isOpen, toggle }
}