import type { TradeDetailOwnerComparisonCohortWire } from "./tradeDetailOwnerComparisonContracts.ts"

export const TRADE_DETAIL_MIN_COHORT_TRADES = 5

export type TradeDetailComparisonFilter = "all" | "accountMode" | "setup" | "session"

export type TradeDetailCohortComparison = {
  tradeCount: number
  avgPnL: number
  winRate: number | null
  avgTargetRr: number | null
  avgRealizedRr: number | null
  avgHoldSeconds: number | null
  pnlPercentile: number | null
  targetRrPercentile: number | null
  realizedRrPercentile: number | null
  holdShorterThanPercent: number | null
  findings: string[]
}

export type TradeDetailCohortBundle = {
  all: TradeDetailCohortComparison | null
  accountMode: TradeDetailCohortComparison | null
  setup: TradeDetailCohortComparison | null
  session: TradeDetailCohortComparison | null
}

export type TradeDetailComparisonFilterContext = {
  canUseAccountMode: boolean
  canUseSetup: boolean
  canUseSession: boolean
}

export function tradeDetailComparisonFilterContext(
  trade: Record<string, unknown>
): TradeDetailComparisonFilterContext {
  const setup = String(trade.setup_description ?? trade.setup ?? "").trim()
  const session = String(trade.session ?? "").trim()
  const mode = String(trade.mode ?? trade.account_type ?? "").trim()
  return {
    canUseAccountMode: mode.length > 0,
    canUseSetup: setup.length > 0,
    canUseSession: session.length > 0,
  }
}

function mapCohort(
  wire: TradeDetailOwnerComparisonCohortWire | null | undefined
): TradeDetailCohortComparison | null {
  if (!wire || wire.trade_count < TRADE_DETAIL_MIN_COHORT_TRADES) return null
  const findings: string[] = []
  if (wire.pnl_percentile != null && wire.pnl_percentile >= 90) {
    findings.push("Top tier performance vs this cohort by P&L.")
  }
  if (
    wire.hold_shorter_than_percent != null &&
    wire.hold_shorter_than_percent >= 75
  ) {
    findings.push("Held shorter than most peers in this cohort.")
  }
  return {
    tradeCount: wire.trade_count,
    avgPnL: wire.avg_pnl ?? 0,
    winRate: wire.win_rate ?? null,
    avgTargetRr: wire.avg_target_rr ?? wire.avg_rr ?? null,
    avgRealizedRr: wire.avg_realized_rr ?? null,
    avgHoldSeconds:
      wire.avg_hold_seconds != null
        ? Math.round(wire.avg_hold_seconds)
        : null,
    pnlPercentile: wire.pnl_percentile ?? null,
    targetRrPercentile: wire.target_rr_percentile ?? wire.rr_percentile ?? null,
    realizedRrPercentile: wire.realized_rr_percentile ?? null,
    holdShorterThanPercent: wire.hold_shorter_than_percent ?? null,
    findings,
  }
}

export function mapTradeDetailOwnerComparisonBundle(data: {
  cohort?: TradeDetailOwnerComparisonCohortWire | null
  cohorts?: {
    all?: TradeDetailOwnerComparisonCohortWire | null
    account_mode?: TradeDetailOwnerComparisonCohortWire | null
    setup?: TradeDetailOwnerComparisonCohortWire | null
    session?: TradeDetailOwnerComparisonCohortWire | null
  } | null
}): TradeDetailCohortBundle {
  const legacyAll = mapCohort(data.cohort)
  if (data.cohorts) {
    return {
      all: mapCohort(data.cohorts.all) ?? legacyAll,
      accountMode: mapCohort(data.cohorts.account_mode),
      setup: mapCohort(data.cohorts.setup),
      session: mapCohort(data.cohorts.session),
    }
  }
  return {
    all: legacyAll,
    accountMode: null,
    setup: null,
    session: null,
  }
}

export function cohortForFilter(
  bundle: TradeDetailCohortBundle,
  filter: TradeDetailComparisonFilter
): TradeDetailCohortComparison | null {
  switch (filter) {
    case "all":
      return bundle.all
    case "accountMode":
      return bundle.accountMode
    case "setup":
      return bundle.setup
    case "session":
      return bundle.session
  }
}

export function comparisonFilterAvailable(
  context: TradeDetailComparisonFilterContext,
  filter: TradeDetailComparisonFilter
): boolean {
  switch (filter) {
    case "all":
      return true
    case "accountMode":
      return context.canUseAccountMode
    case "setup":
      return context.canUseSetup
    case "session":
      return context.canUseSession
  }
}

export function initialComparisonFilter(
  bundle: TradeDetailCohortBundle
): TradeDetailComparisonFilter {
  if (bundle.all) return "all"
  if (bundle.accountMode) return "accountMode"
  if (bundle.setup) return "setup"
  if (bundle.session) return "session"
  return "all"
}