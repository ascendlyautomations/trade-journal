import type { ReelRow } from "@/lib/reels"

type TradeJoin = {
  realized_rr?: unknown
  rr?: unknown
} | null

/** Public feed RR: realized when present on trade join, else post-level targeted RR. */
export function feedTradeDisplayRr(
  post: { rr?: unknown },
  tradeRow: TradeJoin
): unknown {
  const realized = tradeRow?.realized_rr
  if (realized != null && String(realized).trim() !== "") {
    const n = Number(realized)
    if (Number.isFinite(n)) return realized
  }
  return post.rr
}

export function feedTradePnlIsDisplayable(pnl: unknown): boolean {
  if (pnl === null || pnl === undefined) return false
  return Number.isFinite(Number(pnl))
}

/** Linked clip chip is actionable only when reel id resolves (bootstrap embed). */
export function isFeedAttachedReelActionable(
  reel: ReelRow | null | undefined
): reel is ReelRow {
  if (!reel || reel.id == null) return false
  const id = String(reel.id).trim()
  return id !== ""
}