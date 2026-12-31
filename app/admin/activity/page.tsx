"use client"

import { useEffect, useState } from "react"
import { AdminAuditLogList } from "@/app/components/admin/activity/AdminAuditLogList"
import { AdminPageHeader } from "@/app/components/admin/queue/AdminQueuePrimitives"
import { type AdminAuditFeedItem, fetchAdminRecentAudit } from "@/lib/adminAnalytics"
import { useAdminPageAccess } from "@/lib/useAdminPageAccess"
import { supabase } from "@/lib/supabaseClient"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"

const AUDIT_LIMIT = 80

export default function AdminActivityPage() {
  const { checking, allowed } = useAdminPageAccess("activity")
  const [rows, setRows] = useState<AdminAuditFeedItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!allowed) return
    let cancelled = false
    setLoading(true)
    setError(null)
    void (async () => {
      const { data, error: e } = await fetchAdminRecentAudit(supabase, AUDIT_LIMIT)
      if (cancelled) return
      if (e) setError(toUserFacingErrorMessage(e))
      else setError(null)
      setRows(data)
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [allowed])

  if (checking || !allowed) {
    return <p className="tt-admin-page-message">Checking admin access…</p>
  }

  return (
    <div className="tt-admin-page tt-admin-queue-page">
      <AdminPageHeader
        title="Audit log"
        subtitle="Recent moderation and privileged administrative actions from admin_recent_audit."
      />
      <section className="tt-admin-queue-panel p-3">
        <AdminAuditLogList rows={rows} loading={loading} error={error} limit={AUDIT_LIMIT} />
      </section>
    </div>
  )
}