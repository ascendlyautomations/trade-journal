export const PARITY_FIXTURE_FORMAT = "PARITY_FIXTURE_V1" as const

export type ParityFixtureStatus = "approved" | "pending_approval"

export type ParityFixtureTrade = {
  id: string
  account_id?: string
  account_type?: string
  direction?: "Long" | "Short" | string
  pnl?: number | string | null
  points?: number | string | null
  rr?: number | string | null
  entry_time?: string | null
  exit_time?: string | null
  created_at?: string | null
  status?: "open" | "closed" | string
  commission?: number | string | null
  fees?: number | string | null
  copy_group_id?: string | null
  is_copy?: boolean
  duration_seconds?: number | null
  session?: string | null
  symbol?: string | null
}

export type ParityExpectedBlock<T> = {
  status: ParityFixtureStatus
  values: T
  proposed?: T
  notes?: string
}

export type ParityFixtureCase = {
  id: string
  title: string
  tags: string[]
  trades: ParityFixtureTrade[]
  expected: {
    legacy_web_dashboard?: ParityExpectedBlock<{
      totalTrades: number
      pricedCount: number
      winCount: number
      lossCount: number
      breakevenCount: number
      winRatePct: number
      totalPnL: number
    }>
    calendar_semantics?: ParityExpectedBlock<{
      analytics_calendar_day: string | null
      analytics_legacy_trading_day: string | null
      propfirm_trading_day?: string | null
    }>
    sql_trade_daily_stats?: ParityExpectedBlock<{
      trade_count: number
      win_count: number
      loss_count: number
      breakeven_count: number
      net_pnl: number
    }>
  }
}

export type ParityFixtureBundle = {
  format: typeof PARITY_FIXTURE_FORMAT
  version: 1
  generated_at: string
  baseline_commit: string
  cases: ParityFixtureCase[]
}