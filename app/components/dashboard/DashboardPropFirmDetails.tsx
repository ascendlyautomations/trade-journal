"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import {
  buildDashboardPropFirmSnapshot,
  propFirmDetailsHref,
  type DashboardPropFirmAccount,
  type DashboardPropFirmSnapshot,
  type DashboardPropFirmTone,
} from "@/lib/dashboardPropFirmContext"
import { readPropFirmBootstrapCache } from "@/lib/backendV2/propFirmBootstrapCache"
import { snapshotPropFirmBootstrapPageData } from "@/lib/backendV2/propFirmBootstrapRepository"
import type { PropfirmTrade } from "@/lib/propfirmMetrics"
import {
  fetchPayoutCycleHistoryByAccountIds,
  isFundedPropfirmAccount,
  type AccountPayoutCycle,
} from "@/lib/propfirmPayoutCycles"
import { supabase } from "@/lib/supabaseClient"

type DashboardPropFirmDetailsProps = {
  account: DashboardPropFirmAccount
  trades: PropfirmTrade[]
  userId: string | null
}

function statusBadgeClass(tone: DashboardPropFirmTone): string {
  if (tone === "positive") return "tt-dash-prop-firm-status--positive"
  if (tone === "negative") return "tt-dash-prop-firm-status--negative"
  return "tt-dash-prop-firm-status--neutral"
}

function Metric({
  label,
  value,
  valueClassName = "text-[color:var(--tt-text)]",
}: {
  label: string
  value: string
  valueClassName?: string
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-[color:var(--tt-text-muted)]">{label}</p>
      <p
        className={`mt-0.5 truncate text-sm font-semibold tabular-nums ${valueClassName}`}
      >
        {value}
      </p>
    </div>
  )
}

function ProgressRow({
  label,
  value,
  progress,
  met,
}: {
  label: string
  value: string
  progress: number
  met?: boolean
}) {
  const width = `${Math.min(Math.max(progress, 0), 100)}%`
  const bar = met === false ? "bg-amber-400" : met === true ? "bg-[color:var(--tt-positive)]" : "bg-[color:var(--tt-accent)]"
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3 text-[11px]">
        <span className="text-[color:var(--tt-text-muted)]">{label}</span>
        <span className="tabular-nums text-[color:var(--tt-text-secondary)]">{value}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[color:var(--tt-surface-nested)]">
        <div className={`h-full rounded-full ${bar}`} style={{ width }} />
      </div>
    </div>
  )
}

function DetailsBody({ snapshot }: { snapshot: DashboardPropFirmSnapshot }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Metric label="Account Balance" value={snapshot.balanceLabel} />
        {snapshot.profitTarget ? (
          <Metric
            label="Profit Target"
            value={snapshot.profitTarget.remainingLabel}
            valueClassName="text-[color:var(--tt-positive)]"
          />
        ) : null}
        {snapshot.drawdown ? (
          <Metric
            label="Drawdown Remaining"
            value={snapshot.drawdown.remainingLabel}
            valueClassName={
              snapshot.drawdown.danger
                ? "text-[color:var(--tt-negative)]"
                : "text-[color:var(--tt-text)]"
            }
          />
        ) : null}
        {snapshot.consistency ? (
          <Metric
            label="Consistency"
            value={snapshot.consistency.percentLabel}
            valueClassName={
              snapshot.consistency.met
                ? "text-[color:var(--tt-positive)]"
                : "text-amber-500"
            }
          />
        ) : null}
        {snapshot.winningDays ? (
          <Metric label="Winning Days" value={snapshot.winningDays.label} />
        ) : null}
        <Metric
          label="Status"
          value={snapshot.statusLabel}
          valueClassName={
            snapshot.statusTone === "positive"
              ? "text-[color:var(--tt-positive)]"
              : snapshot.statusTone === "negative"
                ? "text-[color:var(--tt-negative)]"
                : "text-[color:var(--tt-text)]"
          }
        />
      </div>
      <div className="mt-3 space-y-2.5">
        {snapshot.profitTarget ? (
          <ProgressRow
            label="Profit target"
            value={`${Math.round(snapshot.profitTarget.progress)}%`}
            progress={snapshot.profitTarget.progress}
          />
        ) : null}
        {snapshot.drawdown ? (
          <ProgressRow
            label="Drawdown used"
            value={snapshot.drawdown.danger ? "At risk" : "Within limit"}
            progress={snapshot.drawdown.usedProgress}
            met={!snapshot.drawdown.danger}
          />
        ) : null}
        {snapshot.winningDays ? (
          <ProgressRow
            label="Winning days"
            value={snapshot.winningDays.label}
            progress={snapshot.winningDays.progress}
            met={snapshot.winningDays.met}
          />
        ) : null}
      </div>
    </>
  )
}

export default function DashboardPropFirmDetails({
  account,
  trades,
  userId,
}: DashboardPropFirmDetailsProps) {
  const funded = isFundedPropfirmAccount(account.mode)
  const [cycles, setCycles] = useState<AccountPayoutCycle[] | null>(
    funded ? null : []
  )
  const [failed, setFailed] = useState(false)
  const href = propFirmDetailsHref(account.id)

  useEffect(() => {
    if (!funded) {
      setCycles([])
      setFailed(false)
      return
    }

    let cancelled = false
    setFailed(false)
    const cached = userId ? readPropFirmBootstrapCache(userId) : null
    if (cached) {
      const snapshot = snapshotPropFirmBootstrapPageData(cached, [account.id])
      setCycles(snapshot.payoutCyclesByAccountId[account.id] ?? [])
      return
    }

    setCycles(null)
    void fetchPayoutCycleHistoryByAccountIds(supabase, [account.id])
      .then((grouped) => {
        if (cancelled) return
        setCycles(grouped[account.id] ?? [])
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })

    return () => {
      cancelled = true
    }
  }, [account.id, funded, userId])

  const snapshot = useMemo(() => {
    if (!cycles) return null
    return buildDashboardPropFirmSnapshot(account, trades, cycles)
  }, [account, trades, cycles])

  return (
    <section
      aria-label="Prop Firm Details"
      className="rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] p-4"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[color:var(--tt-text)]">
            Prop Firm Details
          </p>
          <p className="mt-1 truncate text-sm font-medium text-[color:var(--tt-text-secondary)]">
            {snapshot?.heading ?? account.name ?? "Account"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {snapshot ? (
            <span
              className={`tt-dash-prop-firm-status rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass(snapshot.statusTone)}`}
            >
              {snapshot.statusLabel}
            </span>
          ) : null}
          <Link
            href={href}
            className="text-xs font-medium text-[color:var(--tt-text-link,var(--tt-accent))] transition hover:underline"
          >
            View Details →
          </Link>
        </div>
      </div>

      {failed ? (
        <p className="text-sm text-[color:var(--tt-text-secondary)]">
          Unable to load prop firm details.
        </p>
      ) : snapshot ? (
        <DetailsBody snapshot={snapshot} />
      ) : (
        <div className="space-y-3" aria-hidden="true">
          <div className="grid grid-cols-3 gap-3">
            <div className="h-8 animate-pulse rounded bg-[color:var(--tt-surface-nested)]" />
            <div className="h-8 animate-pulse rounded bg-[color:var(--tt-surface-nested)]" />
            <div className="h-8 animate-pulse rounded bg-[color:var(--tt-surface-nested)]" />
          </div>
          <div className="h-2 animate-pulse rounded-full bg-[color:var(--tt-surface-nested)]" />
        </div>
      )}
    </section>
  )
}