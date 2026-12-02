"use client"

import Link from "next/link"
import {
  isLiveWithdrawalHistoryItem,
  isPropPayoutHistoryItem,
  payoutHistoryItemHref,
  type PayoutHistoryItem,
} from "@/lib/payoutHistory"
import {
  formatTradingAccountModeLabel,
  formatTradingAccountSelectorLabel,
} from "@/lib/tradeAccountDisplay"
import { formatPayoutHistoryDate } from "@/lib/propfirmPayoutCycles"
import { formatCurrency } from "@/lib/formatCurrency"

type WithdrawalHistoryRowProps = {
  item: PayoutHistoryItem
  account:
    | { id: string; name?: string | null; mode?: unknown; category?: unknown }
    | undefined
}

function kindLabel(
  item: PayoutHistoryItem,
  account: WithdrawalHistoryRowProps["account"]
): string {
  if (isPropPayoutHistoryItem(item, account)) return "Prop payout"
  if (isLiveWithdrawalHistoryItem(item, account)) return "Live withdrawal"
  return "Withdrawal"
}

export default function WithdrawalHistoryRow({
  item,
  account,
}: WithdrawalHistoryRowProps) {
  const label = account
    ? formatTradingAccountSelectorLabel(account)
    : item.note?.trim() || "Payout"
  const mode = account ? formatTradingAccountModeLabel(account.mode) : ""
  const dateIso =
    item.source === "fundedCycle"
      ? item.cycle?.ended_at ?? item.cycle?.started_at ?? null
      : item.payoutDate
        ? `${item.payoutDate}T12:00:00.000Z`
        : new Date(item.dateMs).toISOString()

  return (
    <Link
      href={payoutHistoryItemHref(item.id)}
      className="tt-withdrawals-v2-history-row"
    >
      <div className="min-w-0">
        <p className="tt-withdrawals-v2-history-primary truncate">{label}</p>
        <p className="tt-withdrawals-v2-history-secondary">
          {mode ? `${mode} · ` : ""}
          {kindLabel(item, account)}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="tt-withdrawals-v2-history-amount">
          {formatCurrency(item.amount)}
        </p>
        <p className="tt-withdrawals-v2-history-date">
          {formatPayoutHistoryDate(dateIso)}
        </p>
      </div>
    </Link>
  )
}
