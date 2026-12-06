import type { SupabaseClient } from "@supabase/supabase-js"
import { filterAccountsForTradeEntry } from "@/lib/freePlanAccountSlots"
import { loadTradingAccounts, tradingAccountDisplayTitle } from "@/lib/tradingAccounts"

export type BrokerLinkAccountOption = { id: string; name: string }

/** Eligible TradeTraxs accounts for broker link (matches Tradovate V2 modal rules). */
export async function loadBrokerLinkEligibleAccounts(
  client: SupabaseClient,
  userId: string
): Promise<{ accounts: BrokerLinkAccountOption[]; error: string | null }> {
  const id = userId.trim()
  if (!id) return { accounts: [], error: "missing_user" }
  try {
    const { accounts, error } = await loadTradingAccounts(client, id)
    if (error) throw error
    const eligible = filterAccountsForTradeEntry(accounts)
    return {
      accounts: eligible.map((a) => ({
        id: a.id,
        name: tradingAccountDisplayTitle(a),
      })),
      error: null,
    }
  } catch (e) {
    return {
      accounts: [],
      error: e instanceof Error ? e.message : "load_failed",
    }
  }
}