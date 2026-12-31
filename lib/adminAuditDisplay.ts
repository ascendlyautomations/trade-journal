/** Human-readable admin audit action label (display only). */
export function formatAdminAuditAction(action: string): string {
  const trimmed = action.trim()
  if (!trimmed) return "Unknown action"
  return trimmed
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function formatAdminAuditTimestamp(iso: string | null | undefined): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  })
}