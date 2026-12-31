"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { usePathname } from "next/navigation"
import { getCurrentAdminCheckResult } from "@/lib/adminUsers"
import {
  createInitialAdminNavCounts,
  fetchAdminNavCounts,
  unavailableAdminNavCounts,
  type AdminNavCountKey,
  type AdminNavCountsMap,
  type AdminNavCountState,
} from "@/lib/adminNavCounts"
import { supabase } from "@/lib/supabaseClient"

type AdminNavCountsContextValue = {
  counts: AdminNavCountsMap
  refresh: (options?: { silent?: boolean }) => Promise<void>
  getCount: (key: AdminNavCountKey) => AdminNavCountState
}

const AdminNavCountsContext = createContext<AdminNavCountsContextValue | null>(null)

export function AdminNavCountsProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [counts, setCounts] = useState<AdminNavCountsMap>(createInitialAdminNavCounts)
  const [fetchEnabled, setFetchEnabled] = useState(false)
  const initialFetchDone = useRef(false)

  const refresh = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!fetchEnabled) return
      if (!options?.silent) {
        setCounts(createInitialAdminNavCounts())
      }
      const next = await fetchAdminNavCounts(supabase)
      setCounts(next)
    },
    [fetchEnabled]
  )

  useEffect(() => {
    let cancelled = false
    void getCurrentAdminCheckResult().then((check) => {
      if (cancelled) return
      if (check.isAdmin) {
        setFetchEnabled(true)
      } else {
        setCounts(unavailableAdminNavCounts())
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!fetchEnabled) return
    const run = async () => {
      if (!initialFetchDone.current) {
        initialFetchDone.current = true
        await refresh()
        return
      }
      await refresh({ silent: true })
    }
    void run()
  }, [fetchEnabled, pathname, refresh])

  useEffect(() => {
    if (!fetchEnabled) return
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void refresh({ silent: true })
      }
    }
    document.addEventListener("visibilitychange", onVisibility)
    return () => document.removeEventListener("visibilitychange", onVisibility)
  }, [fetchEnabled, refresh])

  const value = useMemo<AdminNavCountsContextValue>(
    () => ({
      counts,
      refresh,
      getCount: (key) => counts[key] ?? { kind: "unavailable" },
    }),
    [counts, refresh]
  )

  return (
    <AdminNavCountsContext.Provider value={value}>{children}</AdminNavCountsContext.Provider>
  )
}

export function useAdminNavCounts(): AdminNavCountsContextValue {
  const ctx = useContext(AdminNavCountsContext)
  if (!ctx) {
    throw new Error("useAdminNavCounts must be used within AdminNavCountsProvider")
  }
  return ctx
}