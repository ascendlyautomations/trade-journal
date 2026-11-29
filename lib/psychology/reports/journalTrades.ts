import { isBacktestTrade } from "../../tradeModeFilters.ts"
import { rpcTradesOwnerRows } from "../../tradeOwnerRead.ts"
import { resolveRealizedRr } from "../../tradePointsAndRealizedRr.ts"
import { supabase } from "../../supabaseClient.ts"
import type { PsychologyReportTrade } from "./types.ts"

type JournalCache = {
  userId: string
  fingerprint: string
  trades: PsychologyReportTrade[]
}

let journalCache: JournalCache | null = null
const inFlight = new Map<string, Promise<PsychologyReportTrade[]>>()

function asNumber(value: unknown): number | null {
  if (value == null || value === "") return null
  const parsed = typeof value === "number" ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function asText(value: unknown): string | null {
  if (value == null) return null
  const trimmed = String(value).trim()
  return trimmed ? trimmed : null
}

function asBoolean(value: unknown): boolean | null {
  if (value == null || value === "") return null
  if (typeof value === "boolean") return value
  if (value === true || value === "true" || value === 1 || value === "1") return true
  if (value === false || value === "false" || value === 0 || value === "0") return false
  return null
}

export function mapPsychologyReportTrade(
  row: Record<string, unknown>
): PsychologyReportTrade | null {
  const id = asText(row.id)
  if (!id) return null
  const entryTime = asText(row.entry_time) ?? asText(row.created_at) ?? ""
  const entryAtMs = entryTime ? Date.parse(entryTime) : Number.NaN
  return {
    id,
    entryAtMs: Number.isFinite(entryAtMs) ? entryAtMs : 0,
    entry_time: entryTime,
    exit_time: asText(row.exit_time),
    trade_date: asText(row.trade_date),
    date: asText(row.date),
    created_at: asText(row.created_at),
    pnl: asNumber(row.pnl),
    rr: asNumber(row.rr),
    realizedRr: resolveRealizedRr(row),
    mode: asText(row.mode),
    account_type: asText(row.account_type),
    accountId: asText(row.account_id),
    emotion: asText(row.emotion),
    confidence: asNumber(row.confidence),
    followedPlan: asBoolean(row.followed_plan),
    executionRating: asNumber(row.execution_rating),
    mistakeType: asText(row.mistake_type),
  }
}

export function journalTradeFingerprint(
  trades: ReadonlyArray<{
    id?: unknown
    updated_at?: unknown
    created_at?: unknown
    entry_time?: unknown
  }>
): string {
  const sorted = [...trades].sort((a, b) => {
    const aTime = Date.parse(String(a.entry_time ?? a.created_at ?? "")) || 0
    const bTime = Date.parse(String(b.entry_time ?? b.created_at ?? "")) || 0
    return bTime - aTime
  })
  const n = sorted.length
  if (n === 0) return "0"
  return `${n}:${sorted[0]?.id ?? ""}:${sorted[n - 1]?.id ?? ""}`
}

function sortDashboardTradesForPsychology<
  T extends { id?: unknown; entry_time?: unknown; created_at?: unknown },
>(trades: readonly T[]): T[] {
  return [...trades].sort((a, b) => {
    const aTime = Date.parse(String(a.entry_time ?? a.created_at ?? "")) || 0
    const bTime = Date.parse(String(b.entry_time ?? b.created_at ?? "")) || 0
    return bTime - aTime
  })
}

export function readPsychologyJournalCache(
  userId: string,
  fingerprint: string
): PsychologyReportTrade[] | undefined {
  if (!journalCache) return undefined
  if (journalCache.userId !== userId || journalCache.fingerprint !== fingerprint) {
    return undefined
  }
  return journalCache.trades
}

export async function ensurePsychologyJournalTrades(
  userId: string,
  dashboardTrades: ReadonlyArray<Record<string, unknown>>
): Promise<PsychologyReportTrade[]> {
  const eligible = dashboardTrades.filter((row) => !isBacktestTrade(row))
  const sorted = sortDashboardTradesForPsychology(eligible)
  const fingerprint = journalTradeFingerprint(sorted)
  const cached = readPsychologyJournalCache(userId, fingerprint)
  if (cached) return cached

  const existing = inFlight.get(`${userId}:${fingerprint}`)
  if (existing) return existing

  const task = (async () => {
    const ids = sorted
      .map((row) => String(row.id ?? "").trim())
      .filter(Boolean)
    const { rows, error } = await rpcTradesOwnerRows(supabase, {
      tradeIds: ids.length ? ids : undefined,
      limit: ids.length ? undefined : undefined,
    })
    if (error) throw error
    if (ids.length > 0 && rows.length === 0) {
      throw new Error("Could not load journal trades for psychology report.")
    }
    const mapped = (rows.length ? rows : sorted)
      .map((row) => mapPsychologyReportTrade(row))
      .filter((row): row is PsychologyReportTrade => row != null)
      .filter((row) => !isBacktestTrade(row))
      .sort((a, b) => b.entryAtMs - a.entryAtMs)
    journalCache = { userId, fingerprint, trades: mapped }
    return mapped
  })().finally(() => {
    inFlight.delete(`${userId}:${fingerprint}`)
  })

  inFlight.set(`${userId}:${fingerprint}`, task)
  return task
}

/** @internal */
export function resetPsychologyJournalCacheForTests(): void {
  journalCache = null
  inFlight.clear()
}
