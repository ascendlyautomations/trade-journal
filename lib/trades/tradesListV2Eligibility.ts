import type { DashboardChartDrilldownSeed } from "../dashboardChartDrilldownStore.ts"
import type { TradesPageAdvancedFilters } from "../tradesPageFilters.ts"
import {
  resolveTradesListV2Mode,
  tradesListV2Active,
  type TradesListV2ModeInput,
} from "./tradesListV2Mode.ts"

export type TradesListV2EligibilityInput = TradesListV2ModeInput

/** When true, journal list uses `rpc_v1_trades_list_bootstrap_v2` (no `fullHistory`). */
export function tradesListV2Eligible(input: TradesListV2EligibilityInput): boolean {
  return tradesListV2Active(resolveTradesListV2Mode(input))
}

export { resolveTradesListV2Mode, tradesListV2Active }