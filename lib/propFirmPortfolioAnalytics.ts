import type { AccountPayoutCycle } from "./propfirmPayoutCycles.ts"
import {
  isEvalPropfirmAccount,
  isFundedPropfirmAccount,
} from "./propfirmPayoutCycles.ts"
import type { PropFirmExpenseAnalytics } from "./propFirmExpenses.ts"
import { formatCents } from "./propFirmExpenses.ts"

export type PropFirmAccountLifecycleCounts = {
  total: number
  eval: number
  funded: number
  other: number
}

export type PropFirmPortfolioRoi = {
  netProfitCents: number
  totalSpentCents: number
  totalPayoutsCents: number
  roiPercent: number | null
  roiLabel: string
}

export function countPropFirmAccountModes(
  accounts: { mode?: string | null }[]
): PropFirmAccountLifecycleCounts {
  let evalCount = 0
  let fundedCount = 0
  for (const account of accounts) {
    if (isFundedPropfirmAccount(account.mode)) fundedCount += 1
    else if (isEvalPropfirmAccount(account.mode)) evalCount += 1
  }
  const total = accounts.length
  return {
    total,
    eval: evalCount,
    funded: fundedCount,
    other: total - evalCount - fundedCount,
  }
}

export function sumCompletedPayoutAmountCents(
  cyclesByAccountId: Record<string, AccountPayoutCycle[]>
): number {
  let total = 0
  for (const cycles of Object.values(cyclesByAccountId)) {
    for (const cycle of cycles) {
      const amount = cycle.payout_amount
      if (amount == null || amount === "") continue
      const parsed = Number(amount)
      if (!Number.isFinite(parsed) || parsed <= 0) continue
      if (cycle.ended_at == null || cycle.ended_at === "") continue
      total += Math.round(parsed * 100)
    }
  }
  return total
}

export function buildPropFirmPortfolioRoi(
  analytics: Pick<
    PropFirmExpenseAnalytics,
  "totalSpentCents" | "totalPayoutsCents" | "netProfitCents"
>): PropFirmPortfolioRoi {
  const { totalSpentCents, totalPayoutsCents, netProfitCents } = analytics
  if (totalSpentCents <= 0) {
    return {
      netProfitCents,
      totalSpentCents,
      totalPayoutsCents,
      roiPercent: null,
      roiLabel: "—",
    }
  }
  const roiPercent = (netProfitCents / totalSpentCents) * 100
  const rounded = Math.round(roiPercent * 10) / 10
  return {
    netProfitCents,
    totalSpentCents,
    totalPayoutsCents,
    roiPercent: rounded,
    roiLabel: `${rounded >= 0 ? "+" : ""}${rounded.toFixed(1)}%`,
  }
}

export function formatPortfolioUsdFromCents(cents: number): string {
  return formatCents(cents)
}