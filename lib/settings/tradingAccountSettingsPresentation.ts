import type { TradingAccountListItem } from "../tradingAccounts.ts"
import { formatTradingAccountMode } from "../tradingAccounts.ts"
import { safeAccountNumberLabel } from "../tradeAccountDisplay.ts"

export type TradingAccountFilterStatus = "Active" | "View Only" | "Hidden"

export function tradingAccountFilterStatusLabel(
  account: Pick<
    TradingAccountListItem,
  "show_in_account_dropdowns" | "can_add_trades"
  >,
  options: { confirmedFree: boolean }
): TradingAccountFilterStatus {
  if (!account.show_in_account_dropdowns) return "Hidden"
  if (options.confirmedFree) {
    return account.can_add_trades ? "Active" : "View Only"
  }
  return "Active"
}

export function tradingAccountIdentifierLabel(
  account: Pick<TradingAccountListItem, "account_number">
): string | null {
  return safeAccountNumberLabel(account.account_number)
}

export function tradingAccountModeLabel(account: TradingAccountListItem): string | null {
  return formatTradingAccountMode(account.mode)
}

export function tradingAccountCategoryLabel(account: TradingAccountListItem): string {
  return account.category?.trim() || "Personal"
}