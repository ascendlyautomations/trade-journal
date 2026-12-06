import { assertContractVersion, type BootstrapMetaV1 } from "../backendV2/versioning.ts"

export type TradeDetailOwnerComparisonCohortWire = {
  trade_count: number
  avg_pnl?: number | null
  win_rate?: number | null
  avg_rr?: number | null
  avg_target_rr?: number | null
  avg_realized_rr?: number | null
  avg_hold_seconds?: number | null
  pnl_percentile?: number | null
  rr_percentile?: number | null
  target_rr_percentile?: number | null
  realized_rr_percentile?: number | null
  hold_shorter_than_percent?: number | null
  long?: TradeDetailOwnerComparisonSideWire | null
  short?: TradeDetailOwnerComparisonSideWire | null
}

export type TradeDetailOwnerComparisonSideWire = {
  trade_count: number
  win_rate?: number | null
  avg_pnl?: number | null
  total_pnl?: number | null
}

export type TradeDetailOwnerComparisonBootstrapV1 = {
  meta: BootstrapMetaV1
  data: {
    cohort?: TradeDetailOwnerComparisonCohortWire | null
    cohorts?: {
      all?: TradeDetailOwnerComparisonCohortWire | null
      account_mode?: TradeDetailOwnerComparisonCohortWire | null
      setup?: TradeDetailOwnerComparisonCohortWire | null
      session?: TradeDetailOwnerComparisonCohortWire | null
    } | null
    ticker_history?: Record<string, unknown> | null
  }
}

export function decodeTradeDetailOwnerComparisonBootstrapV1(
  raw: unknown
): TradeDetailOwnerComparisonBootstrapV1 {
  if (!raw || typeof raw !== "object") {
    throw new Error("TradeDetailOwnerComparisonBootstrapV1: invalid payload")
  }
  const o = raw as TradeDetailOwnerComparisonBootstrapV1
  assertContractVersion(o.meta)
  return o
}