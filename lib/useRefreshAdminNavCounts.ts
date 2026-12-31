"use client"

import { useCallback } from "react"
import { useAdminNavCounts } from "@/app/components/admin/AdminNavCountsProvider"

/** Refresh shared sidebar/overview queue counts after a successful mutation. */
export function useRefreshAdminNavCounts() {
  const { refresh } = useAdminNavCounts()
  return useCallback(async () => {
    await refresh({ silent: true })
  }, [refresh])
}