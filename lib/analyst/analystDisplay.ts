import { formatRR } from "@/lib/formatDisplay"
import { formatEST } from "@/lib/formatEST"
import { formatTradeAccountDisplay } from "@/lib/tradeAccountDisplay"

export type AnalystTradeRow = {
  id: string | number
  ai_feedback?: string | null
  ticker?: string | null
  direction?: string | null
  pnl?: number | null
  created_at?: string | null
  session?: string | null
  entry_price?: unknown
  exit_price?: unknown
  contracts?: unknown
  rr?: unknown
  notes?: string | null
  confluences?: unknown
  top_confluences?: unknown
  mistakes?: unknown
  psychology?: unknown
  psychology_notes?: unknown
  account_id?: string | null
  account_name?: string | null
  account_size?: string | null
  account_type?: string | null
  mode?: string | null
  account_number?: string | null
  image_url?: string | null
}

export function formatAnalystCurrency(val: number | null | undefined) {
  if (val === null || val === undefined) return "—"
  return `${val < 0 ? "-" : ""}$${Math.abs(val).toLocaleString()}`
}

export function formatAnalystPnlSummary(val: number | null | undefined) {
  const formatted = formatAnalystCurrency(val)
  if (val != null && val > 0) return `+${formatted}`
  return formatted
}

export function formatAnalystTradeSummaryDate(createdAt: string | null | undefined) {
  if (!createdAt) return "—"
  const date = new Date(createdAt)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("en-US", {
    month: "numeric",
    day: "numeric",
    year: "2-digit",
  })
}

export function analystSelectedTradeSummaryLine(trade: AnalystTradeRow) {
  const direction = trade.direction || "—"
  return `${trade.ticker} ${direction} • ${formatAnalystPnlSummary(trade.pnl)} • ${formatAnalystTradeSummaryDate(trade.created_at)}`
}

export function formatAnalystConfluences(trade: AnalystTradeRow): string | null {
  const raw = trade.confluences ?? trade.top_confluences
  if (raw == null) return null
  if (Array.isArray(raw)) return raw.map(String).join(", ")
  return String(raw)
}

export function formatAnalystMistakes(trade: AnalystTradeRow): string | null {
  if (trade.mistakes == null) return null
  if (Array.isArray(trade.mistakes)) return trade.mistakes.join(", ")
  return String(trade.mistakes)
}

export function formatAnalystPsychology(trade: AnalystTradeRow): string | null {
  const raw = trade.psychology ?? trade.psychology_notes
  if (raw == null || String(raw).trim() === "") return null
  return String(raw)
}

export { formatEST, formatRR, formatTradeAccountDisplay }