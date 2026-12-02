import type { NotificationRecord } from "./notificationsDisplay"

/** Restrict mark-read mutations to rows that are still unread (avoids redundant badge refresh). */
export function unreadNotificationIdsAmong(
  rows: readonly NotificationRecord[],
  ids: readonly string[]
): string[] {
  if (ids.length === 0 || rows.length === 0) return []
  const unread = new Set(
    rows.filter((row) => !row.read).map((row) => String(row.id))
  )
  const out: string[] = []
  for (const id of ids) {
    const key = String(id)
    if (unread.has(key)) out.push(key)
  }
  return out
}