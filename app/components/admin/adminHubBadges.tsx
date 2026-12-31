"use client"

import type { AdminNavCountKey } from "@/lib/adminNavCounts"
import { adminNavCountNumeric } from "@/lib/adminNavCounts"
import { useAdminNavCounts } from "@/app/components/admin/AdminNavCountsProvider"

export function AdminHubQueueBadge({
  countKey,
  label,
  tone = "blue",
}: {
  countKey: AdminNavCountKey
  label: string
  tone?: "blue" | "emerald" | "amber"
}) {
  const { getCount } = useAdminNavCounts()
  const state = getCount(countKey)
  const value = adminNavCountNumeric(state)

  if (state.kind === "unavailable") {
    return (
      <span
        className="rounded bg-white/10 px-2 py-0.5 text-xs font-semibold text-gray-400"
        title={state.message ?? "Count unavailable"}
      >
        —
      </span>
    )
  }

  if (state.kind === "loading") {
    return (
      <span className="rounded bg-white/10 px-2 py-0.5 text-xs font-semibold text-gray-400">
        …
      </span>
    )
  }

  const toneClass =
    tone === "emerald"
      ? "bg-emerald-500"
      : tone === "amber"
        ? "bg-amber-500"
        : "bg-blue-500"

  return (
    <span
      className={`rounded ${toneClass} px-2 py-0.5 text-xs font-semibold text-white tabular-nums`}
    >
      {value} {label}
    </span>
  )
}