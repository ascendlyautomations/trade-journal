"use client"

import { AdminOverviewDashboard } from "@/app/components/admin/dashboard/AdminOverviewDashboard"
import { useAdminPageAccess } from "@/lib/useAdminPageAccess"

export default function AdminPage() {
  const { checking, allowed } = useAdminPageAccess("/admin")

  if (checking || !allowed) {
    return <p className="tt-admin-page-message">Checking admin access…</p>
  }

  return (
    <div className="tt-admin-page">
      <AdminOverviewDashboard />
    </div>
  )
}