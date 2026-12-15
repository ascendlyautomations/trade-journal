import { DEMO_TRADES } from "./demo/fixtures.ts"

/** Bundled journal rows for reports / rules previews — never mixed with owner data. */
export function traxsProPreviewJournalTrades(): readonly Record<string, unknown>[] {
  return DEMO_TRADES.filter((row) => String(row.mode ?? "") !== "backtest")
}

const PREVIEW_JOURNAL_TRADE_PREFIXES = ["dt-", "demo."] as const
const PREVIEW_BACKTEST_PREFIX = "bt-"

export function allowsTraxsProPreviewTradeNavigation(tradeId: string): boolean {
  const id = String(tradeId ?? "").trim()
  if (!id) return false
  if (id.startsWith(PREVIEW_BACKTEST_PREFIX)) return true
  return PREVIEW_JOURNAL_TRADE_PREFIXES.some((prefix) => id.startsWith(prefix))
}