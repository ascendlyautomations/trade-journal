import { generateAllTradingReports } from "./generateTradingReport"
import { preferenceFingerprint, type PreferenceRuleContext } from "@/lib/analytics/preferenceCompliance"
import { resolveNewTradingReportBadge } from "./tradingReportSeen"
import type {
  NewTradingReportBadge,
  TradingReportPeriodKey,
  TradingReportsSnapshot,
} from "./tradingReportTypes"

const ALL_PERIOD_KEYS: TradingReportPeriodKey[] = [
  "weekly_this",
  "weekly_last",
  "monthly_this",
  "monthly_last",
]

type CacheEntry = {
  userId: string
  data: TradingReportsSnapshot
  invalidated: boolean
  loading: boolean
  tradeFingerprint: string
  preferenceFingerprint: string
  scopeFingerprint: string
}

const reportsByUser = new Map<string, CacheEntry>()
const listeners = new Set<() => void>()
const badgeByUser = new Map<string, NewTradingReportBadge>()

function notify() {
  for (const listener of listeners) {
    listener()
  }
}

function tradeFingerprint(trades: any[]): string {
  if (!trades.length) return "0"
  const head = trades[0]?.id ?? ""
  const tail = trades[trades.length - 1]?.id ?? ""
  return `${trades.length}:${head}:${tail}`
}

export { tradeFingerprint as tradingReportsTradeFingerprint }

export function subscribeTradingReportsCache(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function invalidateTradingReportsCache(userId: string) {
  const entry = reportsByUser.get(userId)
  if (!entry) return
  reportsByUser.set(userId, { ...entry, invalidated: true, preferenceFingerprint: entry.preferenceFingerprint })
  badgeByUser.delete(userId)
  notify()
}

export function getTradingReportsSnapshot(
  userId: string | null | undefined
): TradingReportsSnapshot | null {
  if (!userId) return null
  const entry = reportsByUser.get(userId)
  if (!entry || entry.invalidated || entry.loading) return null
  return entry.data
}

export function isTradingReportsLoading(userId: string | null | undefined): boolean {
  if (!userId) return false
  if (getTradingReportsSnapshot(userId)) return false
  return reportsByUser.get(userId)?.loading === true
}

export function getTradingReportFromSnapshot(
  userId: string | null | undefined,
  periodKey: TradingReportPeriodKey
) {
  return getTradingReportsSnapshot(userId)?.reports[periodKey] ?? null
}

export function getNewTradingReportBadge(
  userId: string | null | undefined
): NewTradingReportBadge {
  if (!userId) return null

  const snapshot = getTradingReportsSnapshot(userId)
  if (!snapshot) {
    badgeByUser.delete(userId)
    return null
  }

  const weeklyLastTrades = snapshot.reports.weekly_last.metrics.tradesTaken > 0
  const monthlyLastTrades = snapshot.reports.monthly_last.metrics.tradesTaken > 0

  const next = resolveNewTradingReportBadge(userId, {
    weeklyLast: weeklyLastTrades,
    monthlyLast: monthlyLastTrades,
  })

  const cached = badgeByUser.get(userId)
  if (cached === next) return cached

  if (next === null) {
    badgeByUser.delete(userId)
    return null
  }

  badgeByUser.set(userId, next)
  return next
}
export function ensureTradingReportsLoaded(
  trades: any[],
  userId: string | null | undefined,
  options: {
    force?: boolean
    preferences?: PreferenceRuleContext | null
    scopeFingerprint?: string
  } = {}
): TradingReportsSnapshot | null {
  if (!userId) return null

  const fingerprint = tradeFingerprint(trades)
  const prefFingerprint = preferenceFingerprint(options.preferences)
  const scopeFingerprint = options.scopeFingerprint ?? "all|all|"
  const existing = reportsByUser.get(userId)

  if (
    !options.force &&
    existing &&
    !existing.invalidated &&
    !existing.loading &&
    existing.tradeFingerprint === fingerprint &&
    existing.preferenceFingerprint === prefFingerprint &&
    existing.scopeFingerprint === scopeFingerprint &&
    existing.data
  ) {
    return existing.data
  }

  const snapshot: TradingReportsSnapshot = {
    reports: generateAllTradingReports(trades, new Date(), options.preferences ?? null),
    computedAt: Date.now(),
  }

  reportsByUser.set(userId, {
    userId,
    data: snapshot,
    invalidated: false,
    loading: false,
    tradeFingerprint: fingerprint,
    preferenceFingerprint: prefFingerprint,
    scopeFingerprint,
  })
  notify()

  return snapshot
}

export function primeTradingReportsFromTrades(userId: string, trades: any[]) {
  if (!userId) return
  const snapshot: TradingReportsSnapshot = {
    reports: generateAllTradingReports(trades),
    computedAt: Date.now(),
  }
  reportsByUser.set(userId, {
    userId,
    data: snapshot,
    invalidated: false,
    loading: false,
    tradeFingerprint: tradeFingerprint(trades),
    preferenceFingerprint: "noprefs",
    scopeFingerprint: "all|all|",
  })
  notify()
}

export { ALL_PERIOD_KEYS }
