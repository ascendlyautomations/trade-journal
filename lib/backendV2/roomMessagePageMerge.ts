/**
 * Stable merge + dedupe for paginated room message history.
 */

export type RoomMessageSortable = {
  id: string
  created_at: string | null
}

export function mergeRoomMessagePages<T extends RoomMessageSortable>(
  olderPage: T[],
  currentMessages: T[]
): T[] {
  const byId = new Map<string, T>()
  for (const message of [...olderPage, ...currentMessages]) {
    byId.set(String(message.id), message)
  }
  return [...byId.values()].sort((a, b) => {
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0
    return ta - tb || String(a.id).localeCompare(String(b.id))
  })
}

export function dedupeRoomMessagesById<T extends { id: string }>(rows: T[]): T[] {
  const seen = new Set<string>()
  const out: T[] = []
  for (const row of rows) {
    const id = String(row.id)
    if (seen.has(id)) continue
    seen.add(id)
    out.push(row)
  }
  return out
}