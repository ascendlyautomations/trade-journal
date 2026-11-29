import type { AiPortfolioScope } from "@/lib/server/ai/aiConversationTypes"
import type { TradingIntelligenceScope } from "@/lib/server/ai/tradingIntelligence/types"
import { analyticsModeEffective } from "@/lib/analytics/analyticsModeEffective"

export function asPortfolioScope(raw: unknown): AiPortfolioScope | null {
  if (!raw || typeof raw !== "object") return null
  const o = raw as Record<string, unknown>
  const preset = o.preset
  if (typeof preset !== "string" && o.accountIds === undefined) return null
  return raw as AiPortfolioScope
}

export function extractPortfolioScopeFromConversation(
  scope: unknown
): AiPortfolioScope | null {
  if (!scope || typeof scope !== "object") return null
  const o = scope as Record<string, unknown>
  const nested = asPortfolioScope(o.portfolioScope)
  if (nested) return nested
  return asPortfolioScope(scope)
}

export function buildTradeAnchorScope(input: {
  accountId: string | null
  accountMode: string | null
  entryAtMs: number
}): TradingIntelligenceScope {
  const mode = input.accountMode?.trim() || "all"
  return {
    preset: "all_time",
    accountIds: input.accountId ? [input.accountId] : undefined,
    accountMode: mode,
    scopeDescription: `Historical peer analytics: same account as selected trade, account type filter "${mode}", includes only trades on or before the selected trade entry time.`,
    historyBeforeEntryMs: input.entryAtMs,
  }
}

/** All eligible accounts through anchor entry — primary Individual Trade AI intelligence scope. */
export function buildTradeAllAccountsBeforeEntryScope(input: {
  accountMode: string | null
  entryAtMs: number
}): TradingIntelligenceScope {
  const mode = input.accountMode?.trim() || "all"
  return {
    preset: "all_time",
    accountMode: mode,
    scopeDescription: `All eligible accounts (account mode "${mode}"), trades on or before the selected trade entry — retrospective context available at entry.`,
    historyBeforeEntryMs: input.entryAtMs,
  }
}

export function buildTradeSameAccountBeforeEntryScope(input: {
  accountId: string | null
  accountMode: string | null
  entryAtMs: number
}): TradingIntelligenceScope {
  const mode = input.accountMode?.trim() || "all"
  return {
    preset: "all_time",
    accountIds: input.accountId ? [input.accountId] : undefined,
    accountMode: mode,
    scopeDescription: `Same account as selected trade, account mode "${mode}", trades on or before entry — account-specific retrospective context.`,
    historyBeforeEntryMs: input.entryAtMs,
  }
}

/** Full eligible journal (respects account mode / copy dedupe); includes trades after anchor entry. */
export function buildTradeCurrentJournalScope(input: {
  accountMode: string | null
}): TradingIntelligenceScope {
  const mode = input.accountMode?.trim() || "all"
  return {
    preset: "all_time",
    accountMode: mode,
    scopeDescription: `Full eligible journal across accounts (mode "${mode}") including trades after the selected trade — use only when later outcomes matter.`,
  }
}

export function accountModeFromTradeRow(
  trade: Record<string, unknown>,
  linkedAccountMode: string | null
): string {
  if (linkedAccountMode?.trim()) return linkedAccountMode.trim().toLowerCase()
  const effective = analyticsModeEffective({
    accountMode: trade.mode as string | null,
    accountType: trade.account_type as string | null,
    tradeMode: trade.trade_mode as string | null,
  })
  if (effective === "unknown") return "all"
  if (effective === "evaluation") return "evaluation"
  return effective
}