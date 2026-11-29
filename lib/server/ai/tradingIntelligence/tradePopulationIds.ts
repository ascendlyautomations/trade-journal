export const TRADE_POPULATION_IDS = [
  "all_accounts_before_entry",
  "same_account_before_entry",
  "current_journal",
] as const

export type TradePopulationId = (typeof TRADE_POPULATION_IDS)[number]

export function tradePopulationLabel(id: TradePopulationId): string {
  switch (id) {
    case "all_accounts_before_entry":
      return "All eligible accounts through selected trade entry"
    case "same_account_before_entry":
      return "Same account as selected trade through entry"
    case "current_journal":
      return "Current journal (all eligible trades, includes trades after entry)"
  }
}

export function tradePopulationToolHint(id: TradePopulationId): string {
  switch (id) {
    case "all_accounts_before_entry":
      return "Use for retrospective comparisons against patterns known at entry — excludes trades after the anchor entry and includes all eligible accounts."
    case "same_account_before_entry":
      return "Use for account-specific history through entry (excludes later trades and other accounts)."
    case "current_journal":
      return "Use only when the trader asks about later outcomes, streaks after this trade, or full-journal context — NOT for pretending later trades were known at entry."
  }
}