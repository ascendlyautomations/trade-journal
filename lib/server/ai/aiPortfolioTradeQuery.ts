import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import type { AiPortfolioScope } from "@/lib/server/ai/aiConversationTypes"
import { mergeResolvedScope } from "@/lib/server/ai/aiPortfolioScopeResolve"
import {
  applyDashboardPortfolioTradeScope,
  type DashboardPortfolioTradeRow,
} from "@/lib/server/ai/dashboardPortfolioTradeFilters"

type Db = SupabaseClient<Database>

export const PORTFOLIO_TRADE_SELECT =
  "id,user_id,account_id,source_account_id,copied_account_ids,copy_trading_group_id,ticker,direction,pnl,rr,realized_rr,max_rr_reached,full_tp,exit_rr,early_exit,points,market_condition,direction,session,strategy,trade_date,date,entry_time,exit_time,created_at,duration_seconds,contracts,dollar_risk,mistake_type,followed_plan,emotion,exit_emotion,confidence,execution_rating,psychology_notes,notes,entry_price,exit_price,top_confluences,mode,account_type,trade_mode,is_public,public_description"

const PAGE_SIZE = 1000

async function loadLinkedAccountModes(
  db: Db,
  userId: string
): Promise<Map<string, string>> {
  const { data } = await db
    .from("accounts")
    .select("id, mode")
    .eq("user_id", userId)

  const map = new Map<string, string>()
  for (const row of data ?? []) {
    const id = String(row.id ?? "").trim()
    if (!id) continue
    const mode = row.mode == null ? "" : String(row.mode).trim()
    if (mode) map.set(id, mode)
  }
  return map
}

async function loadAccountShowInDropdowns(
  db: Db,
  userId: string
): Promise<Map<string, boolean>> {
  const { data } = await db
    .from("accounts")
    .select("id, show_in_account_dropdowns")
    .eq("user_id", userId)

  const map = new Map<string, boolean>()
  for (const row of data ?? []) {
    const id = String(row.id ?? "").trim()
    if (!id) continue
    map.set(id, row.show_in_account_dropdowns !== false)
  }
  return map
}

export async function fetchAllPortfolioTrades(
  db: Db,
  userId: string,
  scope: AiPortfolioScope
): Promise<{ trades: Record<string, unknown>[]; error?: string }> {
  const resolved = mergeResolvedScope(scope)

  const rows: DashboardPortfolioTradeRow[] = []
  let from = 0

  while (true) {
    const { data, error } = await db
      .from("trades")
      .select(PORTFOLIO_TRADE_SELECT)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .range(from, from + PAGE_SIZE - 1)

    if (error) {
      return { trades: rows, error: error.message }
    }
    const batch = (data ?? []) as DashboardPortfolioTradeRow[]
    rows.push(...batch)
    if (batch.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }

  const [linkedAccountModes, accountShowInDropdowns] = await Promise.all([
    loadLinkedAccountModes(db, userId),
    loadAccountShowInDropdowns(db, userId),
  ])
  const filtered = applyDashboardPortfolioTradeScope(
    rows,
    scope,
    resolved,
    linkedAccountModes,
    accountShowInDropdowns
  )

  return { trades: filtered }
}