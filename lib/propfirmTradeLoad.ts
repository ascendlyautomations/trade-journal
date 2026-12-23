import type { SupabaseClient } from "@supabase/supabase-js"
import {
  readPropFirmBootstrapCache,
} from "@/lib/backendV2/propFirmBootstrapCache"
import { snapshotPropFirmBootstrapPageData } from "@/lib/backendV2/propFirmBootstrapRepository"
import {
  sortTradesByTradeSequence,
  type PropfirmTrade,
} from "@/lib/propfirmMetrics"
import { rpcTradesOwnerRows } from "@/lib/tradeOwnerRead"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"

function mapOwnerRowToPropfirmTrade(row: Record<string, unknown>): PropfirmTrade {
  return {
    id: row.id != null ? String(row.id) : null,
    pnl: row.pnl as PropfirmTrade["pnl"],
    date: row.date != null ? String(row.date) : null,
    trade_date: row.trade_date != null ? String(row.trade_date) : null,
    entry_time: row.entry_time != null ? String(row.entry_time) : null,
    exit_time: row.exit_time != null ? String(row.exit_time) : null,
    created_at: row.created_at != null ? String(row.created_at) : null,
  }
}

/**
 * Load prop-firm trades for account scope without selecting `trades.account_id`
 * on the authenticated table (column grant intentionally omitted).
 */
export async function fetchPropfirmTradesForAccounts(
  supabase: SupabaseClient,
  accountIds: readonly (string | number)[],
  options?: { userId?: string | null }
): Promise<{ trades: PropfirmTrade[]; error: string | null }> {
  const allowed = new Set(
    accountIds.map((id) => String(id).trim()).filter(Boolean)
  )
  if (allowed.size === 0) {
    return { trades: [], error: null }
  }

  const userId = options?.userId?.trim()
  if (userId) {
    const cached = readPropFirmBootstrapCache(userId)
    if (cached) {
      const snapshot = snapshotPropFirmBootstrapPageData(cached, [...allowed])
      return {
        trades: sortTradesByTradeSequence(snapshot.trades),
        error: null,
      }
    }
  }

  const { rows, error } = await rpcTradesOwnerRows(supabase)
  if (error) {
    return {
      trades: [],
      error: toUserFacingErrorMessage(error),
    }
  }

  const trades = sortTradesByTradeSequence(
    rows
      .filter((row) => allowed.has(String(row.account_id ?? "").trim()))
      .map(mapOwnerRowToPropfirmTrade)
  )

  return { trades, error: null }
}