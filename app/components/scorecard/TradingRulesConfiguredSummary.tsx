"use client"

import Link from "next/link"
import {
  Brain,
  CalendarClock,
  Settings2,
  Shield,
  Target,
} from "lucide-react"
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
      <section
        className="tt-scorecard-v2-card tt-scorecard-v2-rules-card"
        data-testid="scorecard.configuredRules.loading"
      >
        <p className="text-sm text-[color:var(--tt-text-muted)]">Loading your trading rules…</p>
      </section>
    )
  }

  if (!hasConfiguredGlobalRules(global)) {
    return (
      <section
        className="tt-scorecard-v2-card tt-scorecard-v2-rules-card"
        data-testid="scorecard.configuredRules.empty"
      >
        <div className="tt-scorecard-v2-card-header tt-scorecard-v2-card-header--row">
          <div>
            <h2 className="tt-scorecard-v2-section-heading">Your Trading Rules</h2>
            <p className="tt-scorecard-v2-section-subtitle">
              Set limits and session preferences to power compliance checks.
            </p>
          </div>
        </div>
        <div className="tt-scorecard-v2-inline-empty" role="status">
          <div className="tt-scorecard-v2-inline-empty-icon" aria-hidden>
            <Settings2 className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div className="min-w-0 flex-1 text-left">
            <p className="text-sm font-semibold text-[color:var(--tt-text)]">No rules configured</p>
            <p className="mt-1 text-sm leading-snug text-[color:var(--tt-text-secondary)]">
              Add sessions, limits, and discipline preferences in Settings.
            </p>
            <Link href={EDIT_RULES_HREF} className="tt-v2-btn-primary mt-3 inline-block text-sm">
              Configure rules
            </Link>
          </div>
        </div>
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

  const scheduleItems = compactItems([
    g.preferredSessions.length > 0
      ? { label: "Preferred sessions", value: g.preferredSessions.join(", ") }
      : null,
    g.primaryInstruments.length > 0
      ? { label: "Primary instruments", value: g.primaryInstruments.join(", ") }
      : null,
    plannedHours ? { label: "Planned hours", value: plannedHours } : null,
    g.allowedTradingDays.length > 0
      ? {
          label: "Allowed days",
          value: g.allowedTradingDays.map((d) => weekdayDisplayLabel(d)).join(", "),
        }
      : null,
  ])

  const riskItems = compactItems([
    g.dailyLossLimit != null
      ? {
          label: "Daily loss limit",
          value: `$${g.dailyLossLimit}`,
          note: scopeBucketLabel(g.dailyLossLimitScope),
        }
      : null,
    g.dailyProfitTarget != null
      ? {
          label: "Daily profit stop",
          value: `$${g.dailyProfitTarget}${g.stopAfterDailyProfitTarget ? " (stop)" : ""}`,
          note: scopeBucketLabel(g.dailyProfitRulesScope),
        }
      : null,
    g.maxWeeklyLoss != null
      ? {
          label: "Weekly loss limit",
          value: `$${g.maxWeeklyLoss}`,
          note: scopeBucketLabel(g.maxWeeklyLossScope),
        }
      : null,
    g.maxDrawdownGoal != null
      ? { label: "Max drawdown goal", value: `$${g.maxDrawdownGoal}` }
      : null,
    g.maxRiskPerTrade != null
      ? { label: "Max risk per trade", value: `$${g.maxRiskPerTrade}` }
      : null,
    g.maxContractsPerTrade != null
      ? { label: "Max contracts", value: String(g.maxContractsPerTrade) }
      : null,
  ])

  const qualityItems = compactItems([
    g.minAcceptableRr != null
      ? { label: "Minimum planned R:R", value: String(g.minAcceptableRr) }
      : null,
    g.targetRr != null ? { label: "Target R:R", value: String(g.targetRr) } : null,
    g.maxTradesPerDay != null
      ? {
          label: "Daily trade cap",
          value: String(g.maxTradesPerDay),
          note: scopeBucketLabel(g.maxTradesPerDayScope),
        }
      : null,
  ])

  const disciplineItems = compactItems([
    formatStyle(g.tradingStyle)
      ? { label: "Trading style", value: formatStyle(g.tradingStyle)! }
      : null,
    g.consecutiveLossPause != null
      ? { label: "Consecutive loss pause", value: `${g.consecutiveLossPause} losses` }
      : null,
    g.waitAfterLossMinutes != null
      ? { label: "Wait after loss", value: `${g.waitAfterLossMinutes} min` }
      : null,
    g.breakevenTolerance != null
      ? { label: "Breakeven tolerance", value: `$${g.breakevenTolerance}` }
      : null,
  ])

  return (
    <section className="tt-scorecard-v2-card tt-scorecard-v2-rules-card" data-testid="scorecard.configuredRules">
      <div className="tt-scorecard-v2-card-header tt-scorecard-v2-card-header--row">
        <div className="min-w-0">
          <h2 className="tt-scorecard-v2-section-heading">Your Trading Rules</h2>
          <p className="tt-scorecard-v2-section-subtitle">Saved preferences for this journal.</p>
        </div>
        <Link href={EDIT_RULES_HREF} className="tt-v2-btn-secondary shrink-0 text-sm">
          Edit rules
        </Link>
      </div>

      <div className="tt-scorecard-v2-rule-categories tt-scorecard-v2-rule-categories--flat">
        {scheduleItems.length > 0 ? (
          <RuleCategory icon={CalendarClock} title="Sessions & schedule" items={scheduleItems} />
        ) : null}
        {riskItems.length > 0 ? (
          <RuleCategory icon={Shield} title="Risk & limits" items={riskItems} />
        ) : null}
        {qualityItems.length > 0 ? (
          <RuleCategory icon={Target} title="Trade quality" items={qualityItems} />
        ) : null}
        {disciplineItems.length > 0 ? (
          <RuleCategory icon={Brain} title="Discipline preferences" items={disciplineItems} />
        ) : null}
        {selectedOverride && accountLabel ? (
          <RuleCategory
            icon={Shield}
            title={`Overrides — ${accountLabel}`}
            items={accountOverrideRows(selectedOverride, accountLabel)}
          />
        ) : null}
      </div>
    </section>
  )
}

type RuleItem = { label: string; value: string; note?: string }

function compactItems(items: Array<RuleItem | null>): RuleItem[] {
  return items.filter((row): row is RuleItem => row != null)
}

function RuleCategory({
  icon: Icon,
  title,
  items,
}: {
  icon: typeof CalendarClock
  title: string
  items: RuleItem[]
}) {
  if (items.length === 0) return null
  return (
    <div className="tt-scorecard-v2-rule-category">
      <CategoryHeader icon={Icon} title={title} />
      <ul className="tt-scorecard-v2-rule-list">
        {items.map((row) => (
          <li key={row.label} className="tt-scorecard-v2-rule-row">
            <span className="tt-scorecard-v2-rule-label">{row.label}</span>
            <span className="tt-scorecard-v2-rule-value">{row.value}</span>
            {row.note ? (
              <span className="tt-scorecard-v2-rule-note">Scope: {row.note}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

function CategoryHeader({ icon: Icon, title }: { icon: typeof CalendarClock; title: string }) {
  return (
    <div className="tt-scorecard-v2-rule-category-head">
      <span className="tt-scorecard-v2-rule-category-icon" aria-hidden>
        <Icon className="h-4 w-4" strokeWidth={1.75} />
      </span>
      <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--tt-text-muted)]">
        {title}
      </p>
    </div>
  )
}