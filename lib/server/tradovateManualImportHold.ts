import type { SupabaseClient } from "@supabase/supabase-js"
import { isBrokerMappingOwnedByUser } from "@/lib/integrations/brokerMappingAccess"

const HOLD_MS = 30 * 60 * 1000

export type TradovateProviderSyncState = {
  manualImportHoldUntil?: string
  manualImportPreviewLifecycleKeys?: string[]
}

export function readTradovateProviderSyncState(
  raw: Record<string, unknown> | null | undefined
): TradovateProviderSyncState {
  if (!raw || typeof raw !== "object") return {}
  const holdUntil =
    typeof raw.manualImportHoldUntil === "string"
      ? raw.manualImportHoldUntil
      : undefined
  const keys = Array.isArray(raw.manualImportPreviewLifecycleKeys)
    ? raw.manualImportPreviewLifecycleKeys.filter(
        (k): k is string => typeof k === "string" && k.trim().length > 0
      )
    : undefined
  return {
    manualImportHoldUntil: holdUntil,
    manualImportPreviewLifecycleKeys: keys,
  }
}

export function isManualImportHoldActive(
  state: TradovateProviderSyncState,
  nowMs: number = Date.now()
): boolean {
  const until = state.manualImportHoldUntil
  if (!until) return false
  const ms = new Date(until).getTime()
  return Number.isFinite(ms) && ms > nowMs
}

export async function loadTradovateProviderSyncState(
  supabase: SupabaseClient,
  mappingId: string,
  scope?: { userId: string }
): Promise<TradovateProviderSyncState> {
  let query = supabase
    .from("broker_integration_account_sync")
    .select("provider_sync_state")
    .eq("broker_integration_account_id", mappingId)
  if (scope?.userId) {
    query = query.eq("user_id", scope.userId)
  }
  const { data } = await query.maybeSingle()
  return readTradovateProviderSyncState(
    (data?.provider_sync_state as Record<string, unknown> | null) ?? null
  )
}

export type ManualImportPreviewHoldScope = {
  userId: string
  connectionId: string
  mappingId: string
}

async function mergeAndUpdatePreviewHoldState(
  supabase: SupabaseClient,
  scope: ManualImportPreviewHoldScope,
  merge: (existing: TradovateProviderSyncState) => TradovateProviderSyncState
): Promise<"updated" | "not_owned" | "no_sync_row"> {
  const owned = await isBrokerMappingOwnedByUser(supabase, {
    userId: scope.userId,
    connectionId: scope.connectionId,
    mappingId: scope.mappingId,
    provider: "tradovate",
  })
  if (!owned) return "not_owned"

  const existing = await loadTradovateProviderSyncState(supabase, scope.mappingId, {
    userId: scope.userId,
  })
  const merged = merge(existing)

  const { data, error } = await supabase
    .from("broker_integration_account_sync")
    .update({
      provider_sync_state: merged,
      updated_at: new Date().toISOString(),
    })
    .eq("broker_integration_account_id", scope.mappingId)
    .eq("user_id", scope.userId)
    .eq("connection_id", scope.connectionId)
    .select("broker_integration_account_id")
    .maybeSingle()

  if (error || !data) return "no_sync_row"
  return "updated"
}

export async function setManualImportPreviewHold(
  supabase: SupabaseClient,
  mappingId: string,
  lifecycleKeys: string[],
  scope?: ManualImportPreviewHoldScope
): Promise<void> {
  const holdUntil = new Date(Date.now() + HOLD_MS).toISOString()
  const applyMerge = (existing: TradovateProviderSyncState): TradovateProviderSyncState => ({
    ...existing,
    manualImportHoldUntil: holdUntil,
    manualImportPreviewLifecycleKeys: lifecycleKeys,
  })

  if (scope) {
    await mergeAndUpdatePreviewHoldState(supabase, scope, applyMerge)
    return
  }

  const existing = await loadTradovateProviderSyncState(supabase, mappingId)
  await supabase
    .from("broker_integration_account_sync")
    .update({
      provider_sync_state: applyMerge(existing),
      updated_at: new Date().toISOString(),
    })
    .eq("broker_integration_account_id", mappingId)
}

/** Clears preview hold when mapping is owned by user+connection (BFF entry). */
export async function clearManualImportPreviewHoldForOwner(
  supabase: SupabaseClient,
  scope: ManualImportPreviewHoldScope
): Promise<"updated" | "not_owned" | "no_sync_row"> {
  return mergeAndUpdatePreviewHoldState(supabase, scope, (existing) => {
    const merged: TradovateProviderSyncState = { ...existing }
    delete merged.manualImportHoldUntil
    delete merged.manualImportPreviewLifecycleKeys
    return merged
  })
}

export async function clearManualImportPreviewHold(
  supabase: SupabaseClient,
  mappingId: string,
  scope?: ManualImportPreviewHoldScope
): Promise<void> {
  if (scope) {
    await clearManualImportPreviewHoldForOwner(supabase, scope)
    return
  }

  const existing = await loadTradovateProviderSyncState(supabase, mappingId)
  const merged: TradovateProviderSyncState = { ...existing }
  delete merged.manualImportHoldUntil
  delete merged.manualImportPreviewLifecycleKeys
  await supabase
    .from("broker_integration_account_sync")
    .update({
      provider_sync_state: merged,
      updated_at: new Date().toISOString(),
    })
    .eq("broker_integration_account_id", mappingId)
}
