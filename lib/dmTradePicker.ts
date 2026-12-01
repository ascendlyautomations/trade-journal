import type { SupabaseClient } from "@supabase/supabase-js"
import { getCachedTrades } from "@/lib/appDataCache"
import { isBacktestTradeRow } from "@/lib/tradeMode"
import { rpcTradesOwnerRows } from "@/lib/tradeOwnerRead"

export const DM_TRADE_PICKER_LIMIT = 200

export type DmTradePickerLoadResult = {
  rows: Record<string, unknown>[]
  error: Error | null
  usedCacheFallback: boolean
}

function filterPickerRows(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return rows.filter((row) => !isBacktestTradeRow(row))
}

/**
 * Authorized owner trade list for DM Send Trade picker (`rpc_v1_trades_owner_rows`).
 * Does not read `public.trades` directly (table SELECT is revoked for authenticated role).
 */
export async function loadDmTradePickerRows(
  supabase: SupabaseClient,
  userId: string
): Promise<DmTradePickerLoadResult> {
  const cached = filterPickerRows(
    (getCachedTrades(userId) ?? []) as Record<string, unknown>[]
  )

  const { rows, error } = await rpcTradesOwnerRows(supabase, {
    limit: DM_TRADE_PICKER_LIMIT,
  })

  if (!error) {
    return {
      rows: filterPickerRows(rows),
      error: null,
      usedCacheFallback: false,
    }
  }

  if (cached.length > 0) {
    return { rows: cached, error, usedCacheFallback: true }
  }

  return { rows: [], error, usedCacheFallback: false }
}