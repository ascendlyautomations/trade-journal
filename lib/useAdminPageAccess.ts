"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { getCurrentAdminCheckResult } from "@/lib/adminUsers"

export function useAdminPageAccess(logLabel?: string) {
  const router = useRouter()
  const [checking, setChecking] = useState(true)
  const [allowed, setAllowed] = useState(false)
  const [adminUserId, setAdminUserId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const check = await getCurrentAdminCheckResult()

      if (process.env.NODE_ENV !== "production" && logLabel) {
        console.debug(`[admin-check][${logLabel}] resolved`, {
          userId: check.userId,
          isAdmin: check.isAdmin,
        })
      }

      if (!check.userId) {
        router.replace("/login")
        return
      }

      if (!check.isAdmin) {
        router.replace("/dashboard")
        return
      }

      if (!cancelled) {
        setAdminUserId(check.userId)
        setAllowed(true)
        setChecking(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [router, logLabel])

  return { checking, allowed, adminUserId }
}