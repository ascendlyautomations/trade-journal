import type { SupabaseClient } from "@supabase/supabase-js"
import {
  applyPersonalPinFlagsToDmRows,
  fetchPinnedConversationIds,
} from "@/lib/conversationMemberPreferences"
import {
  fetchHydratedDmConversationsByIds,
  type DmConversationRow,
} from "@/lib/shareToConversations"
import { supabase } from "@/lib/supabaseClient"

/** In-flight pin toggles win over authoritative server snapshots. */
export function reconcilePinnedIdsWithPendingWrites(
  server: Set<string>,
  pending: ReadonlyMap<string, boolean>
): Set<string> {
  if (pending.size === 0) return server
  const next = new Set(server)
  pending.forEach((pinned, id) => {
    if (pinned) next.add(id)
    else next.delete(id)
  })
  return next
}

/**
 * Authoritative personal pins, row reconciliation, and pinned-thread hydration.
 * Failed pin fetch preserves incoming row flags (cached / legacy).
 */
export type SyncPersonalInboxPinsOptions = {
  /** RPC inbox already returned `is_pinned` — skip prefs SELECT when no pending writes. */
  trustBootstrapPinFlags?: boolean
}

export async function syncPersonalInboxPins<T extends { id: string; is_pinned: boolean }>(
  userId: string,
  rows: T[],
  client: SupabaseClient = supabase,
  pendingPinWrites?: ReadonlyMap<string, boolean>,
  mapHydratedDmRow?: (row: DmConversationRow) => T,
  options?: SyncPersonalInboxPinsOptions
): Promise<{
  rows: T[]
  pinnedIds: Set<string>
}> {
  let pinnedIds: Set<string>
  const bootstrapPins =
    options?.trustBootstrapPinFlags === true
      ? new Set(rows.filter((row) => row.is_pinned).map((row) => row.id))
      : null

  try {
    if (
      bootstrapPins &&
      (!pendingPinWrites || pendingPinWrites.size === 0)
    ) {
      pinnedIds = bootstrapPins
    } else {
      pinnedIds = await fetchPinnedConversationIds(userId, undefined, client)
    }
    if (pendingPinWrites?.size) {
      pinnedIds = reconcilePinnedIdsWithPendingWrites(pinnedIds, pendingPinWrites)
    }
  } catch {
    const cached = new Set(
      rows.filter((row) => row.is_pinned === true).map((row) => row.id)
    )
    if (pendingPinWrites?.size) {
      const reconciled = reconcilePinnedIdsWithPendingWrites(cached, pendingPinWrites)
      return {
        rows: applyPersonalPinFlagsToDmRows(rows, reconciled),
        pinnedIds: reconciled,
      }
    }
    return { rows, pinnedIds: cached }
  }

  let merged = applyPersonalPinFlagsToDmRows(rows, pinnedIds)
  const present = new Set(merged.map((row) => row.id))
  const missing = [...pinnedIds].filter((id) => !present.has(id))
  if (missing.length === 0) {
    return { rows: merged, pinnedIds }
  }

  const hydrated = await fetchHydratedDmConversationsByIds(client, userId, missing)
  if (!mapHydratedDmRow) {
    return { rows: merged, pinnedIds }
  }
  const extras = hydrated.map(mapHydratedDmRow)
  merged = applyPersonalPinFlagsToDmRows([...merged, ...extras], pinnedIds)
  return { rows: merged, pinnedIds }
}