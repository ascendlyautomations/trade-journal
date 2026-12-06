import { TRADE_SUMMARY_SCHEMA, type TradeSummaryWireV1 } from "../trade/tradeSummaryV2Contract.ts"

export type TradeOwnerJournalSummaryWire = TradeSummaryWireV1 & {
  account_id?: string | null
  account_name?: string | null
  strategy?: string | null
  entry_price?: unknown
  exit_price?: unknown
  max_rr_reached?: unknown
  source_account_id?: string | null
  copied_account_ids?: string[] | null
  copy_trading_group_id?: string | null
  account_mode?: string | null
  realized_rr?: unknown
}

export type TradesListBootstrapV2 = {
  meta: {
    contract_version: "v2"
    server_time: string
    viewer_id: string | null
  }
  data: {
    accounts: unknown[]
    trades: TradeOwnerJournalSummaryWire[]
    next_cursor: string | null
    page_meta: {
      limit: number
      returned: number
      has_more: boolean
    }
  }
}

export function decodeTradesListBootstrapV2(raw: unknown): TradesListBootstrapV2 {
  if (!raw || typeof raw !== "object") {
    throw new Error("TradesListBootstrapV2: invalid payload")
  }
  const o = raw as TradesListBootstrapV2
  if (o.meta?.contract_version !== "v2") {
    throw new Error(
      `TradesListBootstrapV2: expected contract v2, got ${o.meta?.contract_version ?? "missing"}`
    )
  }
  if (!Array.isArray(o.data?.trades) || !o.data.page_meta) {
    throw new Error("TradesListBootstrapV2: missing data.trades")
  }
  for (const row of o.data.trades) {
    if (row.summary_schema !== TRADE_SUMMARY_SCHEMA) {
      throw new Error("TradesListBootstrapV2: summary_schema mismatch")
    }
  }
  return o
}