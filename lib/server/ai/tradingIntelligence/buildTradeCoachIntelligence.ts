import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import { fetchAllPortfolioTrades } from "@/lib/server/ai/aiPortfolioTradeQuery"
import {
  assembleTradingIntelligenceBundle,
  filterHistoryBeforeTrades,
} from "@/lib/server/ai/tradingIntelligence/buildTradingIntelligenceBundle"
import { prepareAnalyticsPopulation } from "@/lib/server/ai/tradingIntelligence/dynamicAnalytics/preparePopulation"
import {
  buildTradeAllAccountsBeforeEntryScope,
  buildTradeCurrentJournalScope,
  buildTradeSameAccountBeforeEntryScope,
} from "@/lib/server/ai/tradingIntelligence/resolveScope"
import { tradePopulationLabel } from "@/lib/server/ai/tradingIntelligence/tradePopulationIds"
import type {
  TradeAnalyticsPopulation,
  TradingIntelligenceBundle,
} from "@/lib/server/ai/tradingIntelligence/types"

type Db = SupabaseClient<Database>

function tradesForAccount(
  trades: Record<string, unknown>[],
  accountId: string | null
): Record<string, unknown>[] {
  if (!accountId) return trades
  return trades.filter((t) => String(t.account_id ?? "") === accountId)
}

export async function buildTradeCoachIntelligenceBundle(
  db: Db,
  userId: string,
  input: {
    anchorTradeId: string
    accountId: string | null
    accountMode: string
    entryAtMs: number
  }
): Promise<{
  primaryBundle: TradingIntelligenceBundle
  populations: TradeAnalyticsPopulation[]
}> {
  const journalScope = buildTradeCurrentJournalScope({
    accountMode: input.accountMode,
  })
  const { trades: journalTrades, error } = await fetchAllPortfolioTrades(
    db,
    userId,
    journalScope
  )
  const limitations: string[] = []
  if (error) limitations.push(`Trade query failed: ${error}`)

  const beforeAll = filterHistoryBeforeTrades(journalTrades, input.entryAtMs)
  const sameAccount = tradesForAccount(journalTrades, input.accountId)
  const sameAccountBefore = filterHistoryBeforeTrades(
    sameAccount,
    input.entryAtMs
  )

  const scopeAllBefore = buildTradeAllAccountsBeforeEntryScope({
    accountMode: input.accountMode,
    entryAtMs: input.entryAtMs,
  })
  const scopeSameBefore = buildTradeSameAccountBeforeEntryScope({
    accountId: input.accountId,
    accountMode: input.accountMode,
    entryAtMs: input.entryAtMs,
  })

  const [primaryBundle, sameBundle, journalBundle] = await Promise.all([
    assembleTradingIntelligenceBundle(db, userId, scopeAllBefore, beforeAll, {
      anchorTradeId: input.anchorTradeId,
      scopeFingerprint: `trade:${input.anchorTradeId}:all_before`,
      baseLimitations: [
        ...limitations,
        "Primary context population: all eligible accounts through anchor entry (retrospective — as known at entry).",
      ],
    }),
    assembleTradingIntelligenceBundle(
      db,
      userId,
      scopeSameBefore,
      sameAccountBefore,
      {
        anchorTradeId: input.anchorTradeId,
        scopeFingerprint: `trade:${input.anchorTradeId}:acct_before`,
        baseLimitations: limitations,
      }
    ),
    assembleTradingIntelligenceBundle(
      db,
      userId,
      journalScope,
      journalTrades,
      {
        anchorTradeId: input.anchorTradeId,
        scopeFingerprint: `trade:${input.anchorTradeId}:journal`,
        baseLimitations: [
          ...limitations,
          "Current journal population includes trades after the anchor entry — do not treat as information available before entry.",
        ],
      }
    ),
  ])

  const populations: TradeAnalyticsPopulation[] = (
    [
      ["all_accounts_before_entry", primaryBundle],
      ["same_account_before_entry", sameBundle],
      ["current_journal", journalBundle],
    ] as const
  ).map(([id, bundle]) => ({
    id,
    label: tradePopulationLabel(id),
    scopeDescription: bundle.scope.scopeDescription ?? tradePopulationLabel(id),
    analyticsRecords: prepareAnalyticsPopulation(bundle),
  }))

  primaryBundle.tradeAnalyticsPopulations = populations

  return { primaryBundle, populations }
}