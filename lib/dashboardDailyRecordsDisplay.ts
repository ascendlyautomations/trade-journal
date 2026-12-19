import { signedPnlTextClass } from "./financialPresentation.ts"
import { TT_TEXT_PRIMARY_CLASS } from "./webAppearance/semanticColorContract.ts"

export const DASHBOARD_ONLY_ONE_TRADING_DAY_TOOLTIP = "Only one trading day"

/** Stat `positive` prop: green / red / neutral (undefined). */
export function dashboardSignedPnlPositiveFlag(
  value: number
): boolean | undefined {
  if (value > 0) return true
  if (value < 0) return false
  return undefined
}

export function dashboardSignedPnlTailwindClass(value: number): string {
  return signedPnlTextClass(value)
}

export function dashboardSignedPnlKpiClass(value: number): string {
  const tone = signedPnlTextClass(value)
  const base = "text-lg font-semibold tabular-nums"
  if (tone === TT_TEXT_PRIMARY_CLASS) {
    return `${base} tt-dash-value`
  }
  return `${base} ${tone}`
}

export type DashboardWorstDayDisplay = {
  displayValue: string
  /** When null, use neutral styling (single trading day). */
  toneValue: number | null
  valueTitle?: string
}

export function formatDashboardWorstDayDisplay(
  periodTradingDayCount: number,
  worstDay: number,
  formatMoney: (amount: number) => string
): DashboardWorstDayDisplay {
  if (periodTradingDayCount === 1) {
    return {
      displayValue: "—",
      toneValue: null,
      valueTitle: DASHBOARD_ONLY_ONE_TRADING_DAY_TOOLTIP,
    }
  }
  return {
    displayValue: formatMoney(worstDay),
    toneValue: worstDay,
  }
}
