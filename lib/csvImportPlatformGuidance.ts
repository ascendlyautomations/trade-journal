import type { CsvSupportBroker } from "@/lib/csvBrokerHint"

export type CsvImportMethod = "csv" | "broker"

export type PlatformGuidance = {
  exportSteps: string[]
  formatNotes: string[]
}

/** Contextual copy aligned with `csvTradeParsers` capabilities — not invented broker APIs. */
export function platformGuidanceFor(
  platform: CsvSupportBroker
): PlatformGuidance {
  switch (platform) {
    case "Tradovate":
      return {
        exportSteps: [
          "In Tradovate, open your trading reports or performance export.",
          "Export trade history as CSV (raw fill export with buyPrice / sellPrice is supported).",
          "Upload the .csv file below — we detect Tradovate column names automatically.",
        ],
        formatNotes: [
          "Native Tradovate rows use fields such as symbol, buyPrice, sellPrice, boughtTimestamp, pnl.",
          "For automatic live sync instead of a file, use Broker Integrations (Tradovate).",
        ],
      }
    case "TradeZella":
      return {
        exportSteps: [
          "Export your trade history from TradeZella as CSV.",
          "Keep the default header row TradeTraxs expects for TradeZella-shaped files.",
          "Upload the file — we match TradeZella column shapes when detected.",
        ],
        formatNotes: [
          "Generic date / symbol / side / P&L columns also work when headers match our flexible mapper.",
        ],
      }
    case "NinjaTrader":
      return {
        exportSteps: [
          "From NinjaTrader, export executed trades or account performance to CSV.",
          "Include columns for date, instrument, direction/side, and realized P&L where possible.",
          "Upload the .csv file for preview before importing.",
        ],
        formatNotes: [
          "If parsing fails, submit the format from the diagnostics panel or csv-support.",
        ],
      }
    case "TopStep":
      return {
        exportSteps: [
          "Export your evaluation or funded account trade history to CSV from your platform portal.",
          "Ensure headers include trade date, symbol, direction, and P&L.",
          "Select your TradeTraxs destination account, then upload.",
        ],
        formatNotes: ["TopStep-specific headers are best-effort; flexible mapping may apply."],
      }
    case "Quantower":
      return {
        exportSteps: [
          "In Quantower, export trade history or statement data as CSV.",
          "Use a report that includes symbol, side, prices or P&L, and timestamps.",
          "Upload for validation preview, then confirm import.",
        ],
        formatNotes: ["Quantower exports vary by workspace — preview confirms mapped columns."],
      }
    default:
      return {
        exportSteps: [
          "Export trade history from your platform as a .csv file.",
          "Include date, symbol, direction (or side), and realized P&L at minimum.",
          "Upload below — TradeTraxs maps common header aliases automatically.",
        ],
        formatNotes: [
          "Supported flexible headers include Date / Trade Date, Symbol / Ticker, Direction / Side, PnL / Realized P&L, optional entry/exit, contracts, session.",
          "Unsupported formats can be submitted via diagnostics or /csv-support.",
        ],
      }
  }
}