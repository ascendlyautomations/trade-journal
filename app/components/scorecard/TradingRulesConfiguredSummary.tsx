"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import {
  formatMinuteLabel,
  TRADING_STYLE_OPTIONS,
  type TradingPreferenceAccountOverride,
  type TradingPreferenceGlobal,
} from "@/lib/analytics/tradingPreferences"
import type { PreferenceRuleContext } from "@/lib/analytics/preferenceCompliance"
import { scopeBucketLabel, weekdayDisplayLabel } from "@/lib/analytics/tradingRuleScope"

const EDIT_RULES_HREF = "/settings#trading-analytics"

function hasConfiguredGlobalRules(global: TradingPreferenceGlobal | null | undefined): boolean {
  if (!global) return false
  return (
    global.tradingStyle != null ||
    global.preferredSessions.length > 0 ||
    global.primaryInstruments.length > 0 ||
    global.targetRr != null ||
    global.maxTradesPerDay != null ||
    global.dailyLossLimit != null ||
    global.dailyProfitTarget != null ||
    global.maxDrawdownGoal != null ||
    global.plannedStartMinute != null ||
    global.plannedEndMinute != null ||
    global.maxRiskPerTrade != null ||
    global.minAcceptableRr != null ||
    global.maxContractsPerTrade != null ||
    global.maxWeeklyLoss != null ||
    global.allowedTradingDays.length > 0 ||
    global.consecutiveLossPause != null ||
    global.waitAfterLossMinutes != null ||
    global.breakevenTolerance != null
  )
}

function RuleRow({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
      <span className="text-sm text-[color:var(--tt-text-secondary)]">{label}</span>
      <span className="text-sm font-medium text-[color:var(--tt-text)] sm:text-right">{value}</span>
      {note ? (
        <span className="text-[10px] text-[color:var(--tt-text-muted)] sm:basis-full">{note}</span>
      ) : null}
    </div>
  )
}

function formatStyle(id: TradingPreferenceGlobal["tradingStyle"]): string | null {
  if (!id) return null
  return TRADING_STYLE_OPTIONS.find((o) => o.id === id)?.label ?? id
}

function accountOverrideRows(
  override: TradingPreferenceAccountOverride,
  accountLabel: string
): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = []
  if (override.overridesDailyLoss && override.dailyLossLimit != null) {
    rows.push({ label: `Daily loss (${accountLabel})`, value: `$${override.dailyLossLimit}` })
  }
  if (override.overridesDailyProfitTarget && override.dailyProfitTarget != null) {
    rows.push({
      label: `Daily profit target (${accountLabel})`,
      value: `$${override.dailyProfitTarget}`,
    })
  }
  if (override.overridesMaxDrawdownGoal && override.maxDrawdownGoal != null) {
    rows.push({
      label: `Max drawdown goal (${accountLabel})`,
      value: `$${override.maxDrawdownGoal}`,
    })
  }
  return rows
}

type Props = {
  context: PreferenceRuleContext | null
  loading: boolean
  accountFilter: string
  accountLabel: string | null
}

export default function TradingRulesConfiguredSummary({
  context,
  loading,
  accountFilter,
  accountLabel,
}: Props) {
  const global = context?.global

  if (loading) {
    return (
      <section className="tt-scorecard-v2-card" data-testid="scorecard.configuredRules.loading">
        <p className="text-sm text-[color:var(--tt-text-muted)]">Loading your trading rules…</p>
      </section>
    )
  }

  if (!hasConfiguredGlobalRules(global)) {
    return (
      <section className="tt-scorecard-v2-card space-y-3" data-testid="scorecard.configuredRules.empty">
        <h2 className="text-sm font-semibold text-[color:var(--tt-text)]">Your Trading Rules</h2>
        <p className="text-sm text-[color:var(--tt-text-secondary)]">
          You have not configured trading rules yet. Set sessions, limits, and discipline preferences
          to enable automated compliance checks.
        </p>
        <Link href={EDIT_RULES_HREF} className="tt-v2-btn-primary inline-block text-sm">
          Configure rules
        </Link>
      </section>
    )
  }

  const g = global!
  const plannedHours =
    g.plannedStartMinute != null && g.plannedEndMinute != null
      ? `${formatMinuteLabel(g.plannedStartMinute)} – ${formatMinuteLabel(g.plannedEndMinute)}`
      : null

  const selectedOverride =
    accountFilter &&
    accountFilter !== "all" &&
    !accountFilter.startsWith("copy-") &&
    context?.overrides.find((o) => o.accountId === accountFilter)

  return (
    <section className="tt-scorecard-v2-card space-y-4" data-testid="scorecard.configuredRules">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[color:var(--tt-text)]">Your Trading Rules</h2>
          <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">
            Current saved preferences. Compliance uses rules active when each trade occurred when
            revisions are available.
          </p>
        </div>
        <Link href={EDIT_RULES_HREF} className="tt-v2-btn-secondary shrink-0 text-sm">
          Edit Rules
        </Link>
      </div>

      <RuleGroup title="Evaluated in compliance" description="Automated checks when data is present.">
        {g.preferredSessions.length > 0 ? (
          <RuleRow label="Preferred sessions" value={g.preferredSessions.join(", ")} />
        ) : null}
        {g.primaryInstruments.length > 0 ? (
          <RuleRow label="Primary instruments" value={g.primaryInstruments.join(", ")} />
        ) : null}
        {plannedHours ? <RuleRow label="Planned trading hours" value={plannedHours} /> : null}
        {g.allowedTradingDays.length > 0 ? (
          <RuleRow
            label="Allowed trading days"
            value={g.allowedTradingDays.map((d) => weekdayDisplayLabel(d)).join(", ")}
          />
        ) : null}
        {g.minAcceptableRr != null ? (
          <RuleRow label="Minimum planned R:R" value={String(g.minAcceptableRr)} />
        ) : null}
        {g.maxContractsPerTrade != null ? (
          <RuleRow label="Max contracts per trade" value={String(g.maxContractsPerTrade)} />
        ) : null}
        {g.maxRiskPerTrade != null ? (
          <RuleRow label="Max risk per trade" value={`$${g.maxRiskPerTrade}`} />
        ) : null}
        {g.targetRr != null ? (
          <RuleRow label="Target R:R (max reached)" value={String(g.targetRr)} />
        ) : null}
        {g.maxTradesPerDay != null ? (
          <RuleRow
            label="Daily trade cap"
            value={String(g.maxTradesPerDay)}
            note={`Scope: ${scopeBucketLabel(g.maxTradesPerDayScope)}`}
          />
        ) : null}
        {g.dailyLossLimit != null ? (
          <RuleRow
            label="Daily loss limit"
            value={`$${g.dailyLossLimit}`}
            note={`Scope: ${scopeBucketLabel(g.dailyLossLimitScope)}`}
          />
        ) : null}
        {g.dailyProfitTarget != null ? (
          <RuleRow
            label="Daily profit stop"
            value={`$${g.dailyProfitTarget}${g.stopAfterDailyProfitTarget ? " (stop trading)" : ""}`}
            note={`Scope: ${scopeBucketLabel(g.dailyProfitRulesScope)}`}
          />
        ) : null}
        {g.maxWeeklyLoss != null ? (
          <RuleRow
            label="Weekly loss limit"
            value={`$${g.maxWeeklyLoss}`}
            note={`Scope: ${scopeBucketLabel(g.maxWeeklyLossScope)}`}
          />
        ) : null}
      </RuleGroup>

      <RuleGroup
        title="Stored preferences"
        description="Journal guidance — not all fields are automated compliance checks."
      >
        {formatStyle(g.tradingStyle) ? (
          <RuleRow label="Trading style" value={formatStyle(g.tradingStyle)!} />
        ) : null}
        {g.maxDrawdownGoal != null ? (
          <RuleRow label="Max drawdown goal (global)" value={`$${g.maxDrawdownGoal}`} />
        ) : null}
        {g.consecutiveLossPause != null ? (
          <RuleRow label="Consecutive loss pause" value={`${g.consecutiveLossPause} losses`} />
        ) : null}
        {g.waitAfterLossMinutes != null ? (
          <RuleRow label="Wait after loss" value={`${g.waitAfterLossMinutes} min`} />
        ) : null}
        {g.breakevenTolerance != null ? (
          <RuleRow label="Breakeven tolerance" value={`$${g.breakevenTolerance}`} />
        ) : null}
      </RuleGroup>

      {selectedOverride && accountLabel ? (
        <RuleGroup title={`Account overrides — ${accountLabel}`}>
          {accountOverrideRows(selectedOverride, accountLabel).map((row) => (
            <RuleRow key={row.label} label={row.label} value={row.value} />
          ))}
        </RuleGroup>
      ) : null}
    </section>
  )
}

function RuleGroup({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <div className="space-y-2 rounded-lg border border-[color:var(--tt-border-subtle)] bg-[color:var(--tt-surface-nested)] p-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--tt-text-muted)]">
          {title}
        </p>
        {description ? (
          <p className="mt-0.5 text-[11px] text-[color:var(--tt-text-muted)]">{description}</p>
        ) : null}
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  )
}