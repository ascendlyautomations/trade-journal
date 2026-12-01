import {
  TRADING_SESSION_DISPLAY_ORDER,
  normalizeTradingSessionLabel,
  tradingSessionDisplayName,
  type TradingSessionLabel,
} from "./tradingSession.ts"

export type DashboardSessionBucket = TradingSessionLabel

export const DASHBOARD_SESSION_DISPLAY_ORDER: readonly DashboardSessionBucket[] =
  TRADING_SESSION_DISPLAY_ORDER

/** Recharts / SVG fills — appearance-aware CSS vars (see `web-v2-appearance.css`). */
export const DASHBOARD_SESSION_COLORS: Record<DashboardSessionBucket, string> = {
  "NY AM": "var(--tt-cat-session-ny-am)",
  "NY Lunch": "var(--tt-cat-session-ny-lunch)",
  "NY PM": "var(--tt-cat-session-ny-pm)",
  London: "var(--tt-cat-session-london)",
  Asia: "var(--tt-cat-session-asia)",
  After: "var(--tt-cat-session-after)",
}

export const DASHBOARD_SESSION_COLOR_FALLBACK = "var(--tt-cat-neutral)"

/** Map stored session text to dashboard analytics buckets. */
export function normalizeSessionBucket(
  sessionRaw: string | null | undefined
): DashboardSessionBucket | null {
  return normalizeTradingSessionLabel(sessionRaw)
}

export function dashboardSessionDisplayName(name: DashboardSessionBucket): string {
  return tradingSessionDisplayName(name)
}

export type SessionBucketTotals = {
  totalTrades: number
  wins: number
  totalPnL: number
}

/** Zeroed session rows for every canonical bucket (marketing + dashboard local analytics). */
export function createEmptySessionBuckets(): Record<
  DashboardSessionBucket,
  SessionBucketTotals
> {
  return Object.fromEntries(
    DASHBOARD_SESSION_DISPLAY_ORDER.map((name) => [
      name,
      { totalTrades: 0, wins: 0, totalPnL: 0 },
    ])
  ) as Record<DashboardSessionBucket, SessionBucketTotals>
}

/** Defensive increment — no-ops if the bucket key is missing from the record. */
export function applyTradeToSessionBucket(
  buckets: Record<DashboardSessionBucket, SessionBucketTotals>,
  bucket: DashboardSessionBucket,
  pnl: number
): void {
  const row = buckets[bucket]
  if (!row) return
  row.totalTrades += 1
  row.totalPnL += pnl
  if (pnl > 0) row.wins += 1
}
