import { flexNum } from "../backendV2/analyticsDashboardV3Contracts.ts"
import type { TradeOwnerJournalSummaryWire } from "../backendV2/tradesListBootstrapV2Contracts.ts"

function flexBool(v: unknown): boolean | undefined {
  if (v == null) return undefined
  if (typeof v === "boolean") return v
  if (typeof v === "object" && v !== null && "value" in v) {
    return Boolean((v as { value?: boolean }).value)
  }
  return undefined
}

/** Map owner journal summary wire → trades page / card row shape. */
export function mapOwnerJournalSummaryWireToTradeRow(
  wire: TradeOwnerJournalSummaryWire
): Record<string, unknown> {
  return {
    id: wire.id,
    user_id: wire.user_id,
    ticker: wire.ticker ?? null,
    direction: wire.direction ?? null,
    pnl: flexNum(wire.pnl as Parameters<typeof flexNum>[0]),
    rr: flexNum(wire.rr as Parameters<typeof flexNum>[0]),
    realized_rr: flexNum(wire.realized_rr as Parameters<typeof flexNum>[0]),
    points: flexNum(wire.points as Parameters<typeof flexNum>[0]),
    contracts: flexNum(wire.contracts as Parameters<typeof flexNum>[0]),
    entry_time: wire.entry_time ?? null,
    exit_time: wire.exit_time ?? null,
    entry_price: flexNum(wire.entry_price as Parameters<typeof flexNum>[0]),
    exit_price: flexNum(wire.exit_price as Parameters<typeof flexNum>[0]),
    created_at: wire.created_at,
    is_public: flexBool(wire.is_public) ?? false,
    public_description: wire.public_description ?? null,
    note_preview: wire.note_preview ?? null,
    image_url: wire.image_url ?? null,
    image_crop: wire.image_crop ?? null,
    image_display_mode: wire.image_display_mode ?? null,
    mode: wire.mode ?? null,
    account_type: wire.account_type ?? null,
    trade_mode: wire.trade_mode ?? null,
    duration_seconds: flexNum(wire.duration_seconds as Parameters<typeof flexNum>[0]),
    duration_text: wire.duration_text ?? null,
    session: wire.session ?? null,
    account_id: wire.account_id ?? null,
    account_name: wire.account_name ?? null,
    strategy: wire.strategy ?? null,
    max_rr_reached: flexNum(wire.max_rr_reached as Parameters<typeof flexNum>[0]),
    source_account_id: wire.source_account_id ?? null,
    copied_account_ids: wire.copied_account_ids ?? null,
    copy_trading_group_id: wire.copy_trading_group_id ?? null,
  }
}