import { assertContractVersion, type BootstrapMetaV1 } from "./versioning.ts"

export type FlexNum = { value?: number | null } | number | null

export function flexNum(v: FlexNum | undefined): number | null {
  if (v == null) return null
  if (typeof v === "number") return Number.isFinite(v) ? v : null
  const n = v.value
  return typeof n === "number" && Number.isFinite(n) ? n : null
}

export type AnalyticsDashboardMetricsWireV1 = {
  trade_count: number
  win_count: number
  loss_count: number
  breakeven_count: number
  net_pnl: FlexNum
  gross_profit: FlexNum
  gross_loss: FlexNum
  long_count: number
  long_pnl: FlexNum
  short_count: number
  short_pnl: FlexNum
  sum_rr: FlexNum
  rr_count: number
  sum_hold_seconds: FlexNum
  hold_count: number
  largest_win: FlexNum | null
  largest_loss: FlexNum | null
}

export type AnalyticsDashboardEquityWireV1 = {
  points: Array<{ i?: number; t?: string; v: FlexNum }>
  max_drawdown: FlexNum
  current_equity: FlexNum
}

export type AnalyticsDashboardPresetBundleV1 = {
  preset: string
  start: string
  end: string
  metrics: AnalyticsDashboardMetricsWireV1
  equity?: AnalyticsDashboardEquityWireV1
  distributions?: Record<string, unknown>
  insights?: unknown[]
}

export type AnalyticsDashboardBootstrapV3 = {
  meta: BootstrapMetaV1
  data: {
    revision?: FlexNum
    as_of_et: string
    payload_kind?: string | null
    payout_total?: FlexNum | null
    accounts: unknown[]
    presets?: Record<string, AnalyticsDashboardPresetBundleV1>
    account_preset_metrics?: Array<{
      account_id: string
      presets: Record<string, { preset: string; start: string; end: string; metrics: AnalyticsDashboardMetricsWireV1 }>
    }>
    scopes?: Array<{
      account_id?: string | null
      presets: Record<string, AnalyticsDashboardPresetBundleV1>
    }>
  }
}

export function revisionInt(bootstrap: AnalyticsDashboardBootstrapV3): number {
  const r = bootstrap.data.revision
  const n = flexNum(r as FlexNum)
  return n != null ? Math.trunc(n) : 0
}

export function aggregatePresets(
  bootstrap: AnalyticsDashboardBootstrapV3
): Record<string, AnalyticsDashboardPresetBundleV1> {
  if (bootstrap.data.presets && Object.keys(bootstrap.data.presets).length > 0) {
    return bootstrap.data.presets
  }
  const legacy = bootstrap.data.scopes?.find((s) => !s.account_id)?.presets
  return legacy ?? {}
}

export function decodeAnalyticsDashboardBootstrapV3(
  raw: unknown
): AnalyticsDashboardBootstrapV3 {
  if (!raw || typeof raw !== "object") {
    throw new Error("AnalyticsDashboardBootstrapV3: invalid payload")
  }
  const o = raw as AnalyticsDashboardBootstrapV3
  assertContractVersion(o.meta)
  if (!o.data?.as_of_et) {
    throw new Error("AnalyticsDashboardBootstrapV3: missing as_of_et")
  }
  return o
}

export type AnalyticsDailyRangeBootstrapV1 = {
  revision?: FlexNum
  state_updated_at?: string | null
  start: string
  end: string
  account_id?: string | null
  mode?: string | null
  days: Array<Record<string, unknown>>
  summary: Record<string, unknown>
}

export function decodeAnalyticsDailyRangeBootstrapV1(
  raw: unknown
): AnalyticsDailyRangeBootstrapV1 {
  if (!raw || typeof raw !== "object") {
    throw new Error("AnalyticsDailyRangeBootstrapV1: invalid payload")
  }
  const o = raw as AnalyticsDailyRangeBootstrapV1
  if (!o.start || !o.end || !Array.isArray(o.days)) {
    throw new Error("AnalyticsDailyRangeBootstrapV1: missing range fields")
  }
  return o
}

export type AnalyticsCalendarDayTradesBootstrapV1 = {
  revision?: FlexNum
  calendar_day: string
  aggregate: Record<string, unknown>
  trades: Array<Record<string, unknown>>
}

export function decodeAnalyticsCalendarDayTradesBootstrapV1(
  raw: unknown
): AnalyticsCalendarDayTradesBootstrapV1 {
  if (!raw || typeof raw !== "object") {
    throw new Error("AnalyticsCalendarDayTradesBootstrapV1: invalid payload")
  }
  const o = raw as AnalyticsCalendarDayTradesBootstrapV1
  if (!o.calendar_day || !Array.isArray(o.trades)) {
    throw new Error("AnalyticsCalendarDayTradesBootstrapV1: missing trades")
  }
  return o
}

export type AnalyticsDashboardChartsV3Response = {
  meta: BootstrapMetaV1
  data: {
    presets: AnalyticsDashboardChartsPresetMapWire
  }
}

export type AnalyticsDashboardChartsPresetMapWire = Record<
  string,
  {
    equity?: AnalyticsDashboardEquityWireV1
    distributions?: Record<string, unknown>
    insights?: unknown[]
  }
>

export function decodeAnalyticsDashboardChartsV3(
  raw: unknown
): AnalyticsDashboardChartsV3Response {
  if (!raw || typeof raw !== "object") {
    throw new Error("AnalyticsDashboardChartsV3: invalid payload")
  }
  const o = raw as AnalyticsDashboardChartsV3Response
  assertContractVersion(o.meta)
  return o
}