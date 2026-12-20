import type { TradingAccountListItem } from "../tradingAccounts.ts"
import {
  formatTradingAccountMode,
  formatTradingAccountSize,
} from "../tradingAccounts.ts"
import { safeAccountNumberLabel } from "../tradeAccountDisplay.ts"

export type TradingAccountModeBadgeKind =
  | "live"
  | "funded"
  | "evaluation"
  | "sim"
  | "other"
  | null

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

export function tradingAccountModeBadgeKind(
  account: Pick<TradingAccountListItem, "mode">,
): TradingAccountModeBadgeKind {
  const raw = String(account.mode ?? "").trim().toLowerCase()
  if (!raw) return null
  if (raw === "live") return "live"
  if (raw === "funded") return "funded"
  if (raw === "eval" || raw === "evaluation") return "evaluation"
  if (raw === "sim") return "sim"
  return "other"
}

export function tradingAccountModeBadgeLabel(
  account: Pick<TradingAccountListItem, "mode">,
): string | null {
  const kind = tradingAccountModeBadgeKind(account)
  if (kind === "live") return "Live"
  if (kind === "funded") return "Funded"
  if (kind === "evaluation") return "Evaluation"
  if (kind === "sim") return "Sim"
  const formatted = formatTradingAccountMode(account.mode)
  return formatted
}

export function tradingAccountBalanceLabel(
  account: Pick<TradingAccountListItem, "size">,
): string | null {
  const formatted = formatTradingAccountSize(account.size).trim()
  if (!formatted || formatted === "—") return null
  return formatted
}