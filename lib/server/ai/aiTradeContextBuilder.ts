import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import { formatTradeDataSection } from "@/lib/analyzeTradePrompt"
import { resolveDashboardTradeDate } from "@/lib/dashboardTradeDate"
import { mapCheckInRow } from "@/lib/dailyCheckIn/repository"
import { psychologyTradeDateKey } from "@/lib/psychology/tradeDateKey"
import { buildTradingIntelligenceBundle } from "@/lib/server/ai/tradingIntelligence/buildTradingIntelligenceBundle"
import { composeCoachContext } from "@/lib/server/ai/tradingIntelligence/composeCoachContext"
import {
  accountModeFromTradeRow,
  buildTradeAnchorScope,
} from "@/lib/server/ai/tradingIntelligence/resolveScope"
import {
  formatRulesBlock,
} from "@/lib/server/ai/tradingIntelligence/buildTradingIntelligenceBundle"
import { formatTradingRulesContextBlock } from "@/lib/server/ai/aiTradingRulesContext"
import type { TradingIntelligenceBundle } from "@/lib/server/ai/tradingIntelligence/types"

const TRADE_SELECT =
  "id,user_id,account_id,ticker,direction,pnl,rr,realized_rr,max_rr_reached,full_tp,early_exit,exit_rr,entry_price,exit_price,entry_time,exit_time,trade_date,date,session,strategy,mode,contracts,dollar_risk,points,notes,public_description,top_confluences,mistake_type,confidence,emotion,followed_plan,psychology_notes,exit_emotion,execution_rating,account_type,trade_mode,duration_seconds,duration_text,image_url,created_at"

type Db = SupabaseClient<Database>

function present(value: unknown): boolean {
  if (value == null) return false
  if (typeof value === "string") return value.trim().length > 0
  if (typeof value === "number") return Number.isFinite(value)
  if (Array.isArray(value)) return value.length > 0
  return true
}

function formatNullable(label: string, value: unknown, lines: string[]) {
  if (!present(value)) {
    lines.push(`${label}: (not logged)`)
    return
  }
  lines.push(`${label}: ${String(value)}`)
}

function formatCheckInSection(checkIn: Record<string, unknown> | null): string {
  if (!checkIn) {
    return "DAILY PSYCHOLOGY CHECK-IN: No check-in found for this trade date (not missing as zero — data unavailable)."
  }
  const lines: string[] = ["DAILY PSYCHOLOGY CHECK-IN (same trading day):"]
  const fields: Array<[string, string]> = [
    ["Morning rating", "morningRating"],
    ["Energy", "energyLevel"],
    ["Stress", "stressLevel"],
    ["Focus", "focusLevel"],
    ["Sleep hours", "sleepHours"],
    ["Sleep quality", "sleepQuality"],
    ["Notes", "notes"],
  ]
  for (const [label, key] of fields) {
    formatNullable(label, checkIn[key], lines)
  }
  return lines.join("\n")
}

export type AuthoritativeTradeContext = {
  tradeForPrompt: Record<string, unknown>
  historyContextText: string
  supplementalSections: string
  imagePath: string | null
  accountLabel: string | null
  intelligenceBundle: TradingIntelligenceBundle
}

export async function buildAuthoritativeTradeContext(
  db: Db,
  userId: string,
  tradeId: string,
  options?: { userQuestion?: string; priorUserText?: string }
): Promise<AuthoritativeTradeContext | null> {
  const { data: tradeRow, error: tradeError } = await db
    .from("trades")
    .select(TRADE_SELECT)
    .eq("id", tradeId)
    .eq("user_id", userId)
    .maybeSingle()

  if (tradeError || !tradeRow) return null

  let accountLabel: string | null = null
  let linkedMode: string | null = null
  if (tradeRow.account_id) {
    const { data: account } = await db
      .from("accounts")
      .select("name, mode, category")
      .eq("id", tradeRow.account_id)
      .maybeSingle()
    accountLabel = account?.name?.trim() || null
    linkedMode = account?.mode ? String(account.mode) : null
  }

  const entryAtMs = resolveDashboardTradeDate(tradeRow)?.getTime() ?? Date.now()
  const intelScope = buildTradeAnchorScope({
    accountId: tradeRow.account_id ? String(tradeRow.account_id) : null,
    accountMode: accountModeFromTradeRow(
      tradeRow as Record<string, unknown>,
      linkedMode
    ),
    entryAtMs,
  })

  const bundle = await buildTradingIntelligenceBundle(db, userId, intelScope, {
    anchorTradeId: tradeId,
  })

  const composed = composeCoachContext({
    bundle,
    coach: "trade",
    userQuestion:
      options?.userQuestion?.trim() ||
      "Explain this trade in context of my historical patterns.",
    priorUserText: options?.priorUserText ?? "",
    anchorTradeId: tradeId,
  })

  const tradeForPrompt: Record<string, unknown> = {
    ...tradeRow,
    confluences: tradeRow.top_confluences,
    psychology: tradeRow.psychology_notes,
    mistakes: tradeRow.mistake_type,
    trade_date: tradeRow.trade_date ?? tradeRow.date,
  }

  const psychologyLines: string[] = ["PSYCHOLOGY & DISCIPLINE (trade fields):"]
  formatNullable("Confidence", tradeRow.confidence, psychologyLines)
  formatNullable("Emotion", tradeRow.emotion, psychologyLines)
  formatNullable("Exit emotion", tradeRow.exit_emotion, psychologyLines)
  formatNullable("Followed plan", tradeRow.followed_plan, psychologyLines)
  formatNullable("Execution rating", tradeRow.execution_rating, psychologyLines)
  formatNullable("Mistake type", tradeRow.mistake_type, psychologyLines)
  formatNullable("Psychology notes", tradeRow.psychology_notes, psychologyLines)

  const rrLines: string[] = ["RISK / REWARD (explicit — missing ≠ zero):"]
  formatNullable("Planned / stored RR", tradeRow.rr, rrLines)
  formatNullable("Realized RR", tradeRow.realized_rr, rrLines)
  formatNullable("Max RR reached", tradeRow.max_rr_reached, rrLines)
  formatNullable("Exit RR", tradeRow.exit_rr, rrLines)
  formatNullable("Full take-profit", tradeRow.full_tp, rrLines)
  formatNullable("Early exit flag", tradeRow.early_exit, rrLines)
  formatNullable("Dollar risk", tradeRow.dollar_risk, rrLines)

  const economicsLines: string[] = ["ECONOMICS:"]
  formatNullable("P&L", tradeRow.pnl, economicsLines)
  formatNullable("Contracts / size", tradeRow.contracts, economicsLines)
  formatNullable("Points", tradeRow.points, economicsLines)
  economicsLines.push("Commissions: (not stored per trade — do not invent).")

  const metaLines: string[] = ["TRADE META:"]
  formatNullable("Account", accountLabel ?? tradeRow.account_type, metaLines)
  formatNullable("Account type", tradeRow.account_type, metaLines)
  formatNullable("Trade mode", tradeRow.trade_mode ?? tradeRow.mode, metaLines)
  formatNullable("Strategy", tradeRow.strategy, metaLines)
  formatNullable("Session", tradeRow.session, metaLines)
  formatNullable("Setup / confluences", tradeRow.top_confluences, metaLines)

  let checkInBlock = "DAILY PSYCHOLOGY CHECK-IN: (not loaded)"
  try {
    const dayKey = psychologyTradeDateKey({
      trade_date: tradeRow.trade_date ?? tradeRow.date,
      entry_time: tradeRow.entry_time,
      created_at: tradeRow.created_at,
    })
    const { data: checkInRow } = await db
      .from("trader_daily_check_ins")
      .select(
        "id,user_id,check_in_date,sleep_hours,sleep_quality,morning_rating,stress_level,energy_level,focus_level,notes,created_at,updated_at"
      )
      .eq("user_id", userId)
      .eq("check_in_date", dayKey)
      .maybeSingle()
    const match = checkInRow ? mapCheckInRow(checkInRow) : null
    checkInBlock = formatCheckInSection(
      match ? (match as unknown as Record<string, unknown>) : null
    )
  } catch {
    checkInBlock =
      "DAILY PSYCHOLOGY CHECK-IN: Unable to load check-ins for this trade date."
  }

  let rulesBlock = formatRulesBlock(bundle)
  if (bundle.rulesAnalytics) {
    rulesBlock += `\n\nTHIS TRADE:\n${formatTradingRulesContextBlock(bundle.rulesAnalytics, { tradeId })}`
  }

  const intelligenceBlock = [
    "SCOPED TRADING INTELLIGENCE (full population for account history through this entry):",
    composed.authorityBlock,
    composed.sampleRowBlock,
    composed.limitations.length
      ? `LIMITATIONS:\n${composed.limitations.map((l) => `- ${l}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n")

  const supplementalSections = [
    metaLines.join("\n"),
    economicsLines.join("\n"),
    rrLines.join("\n"),
    psychologyLines.join("\n"),
    checkInBlock,
    rulesBlock,
    "",
    "STRUCTURED TRADE FIELDS:",
    formatTradeDataSection(tradeForPrompt),
  ].join("\n\n")

  return {
    tradeForPrompt,
    historyContextText: intelligenceBlock,
    supplementalSections,
    imagePath: tradeRow.image_url ?? null,
    accountLabel,
    intelligenceBundle: bundle,
  }
}