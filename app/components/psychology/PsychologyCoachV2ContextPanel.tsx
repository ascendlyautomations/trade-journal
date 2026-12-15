"use client"

import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import HelpHint from "@/app/components/ui/HelpHint"
import { PSYCHOLOGY_RELIABILITY_HELP } from "@/lib/psychology/psychologyV2HelpCopy"
import type { PsychologyCoachFacts } from "@/lib/psychology/reports/types"
import { formatPsychologyWinRate, formatPsychologyMoney } from "@/lib/psychology/reports/format"
import { reliabilityLabel } from "@/lib/psychology/reports/metrics"

type Props = {
  facts: PsychologyCoachFacts
}

export default function PsychologyCoachV2ContextPanel({ facts }: Props) {
  const coach = facts.deterministicCoach
  const { baseline, scopeTradePsychology, tradingRulesCompliance, reportMeta } = facts

  return (
    <aside className="tt-psych-coach-v2-context" data-testid="psychologyCoach.context">
      <div className="tt-psych-coach-v2-context-card tt-psych-coach-v2-context-card--static">
        <p className="tt-psych-coach-v2-kicker">Current focus</p>
        <p className="tt-psych-coach-v2-body mt-2">{coach.overview}</p>
        <p className="tt-psych-coach-v2-context-meta mt-2">
          {reliabilityLabel(baseline.reliability)} reliability · {baseline.tradeCount} trades in
          scope
          <HelpHint body={PSYCHOLOGY_RELIABILITY_HELP} className="ml-1 align-middle" />
        </p>
      </div>

      <div className="tt-psych-coach-v2-context-card tt-psych-coach-v2-context-card--static">
        <p className="tt-psych-coach-v2-kicker">Performance snapshot</p>
        <dl className="tt-psych-coach-v2-context-stats">
          <Stat label="Win rate" value={formatPsychologyWinRate(baseline.winRate)} />
          <Stat
            label="Avg P&L"
            value={
              baseline.averagePnL != null ? formatPsychologyMoney(baseline.averagePnL) : "—"
            }
          />
          <Stat label="Matched days" value={String(reportMeta.matchedDayCount)} />
          <Stat label="Coverage" value={`${scopeTradePsychology.psychologyCoveragePercent}%`} />
          {scopeTradePsychology.planAdherencePercent != null ? (
            <Stat
              label="Plan adherence"
              value={`${scopeTradePsychology.planAdherencePercent}%`}
            />
          ) : null}
          {tradingRulesCompliance?.adherencePercent != null ? (
            <Stat
              label="Rules adherence"
              value={`${tradingRulesCompliance.adherencePercent}%`}
            />
          ) : null}
        </dl>
      </div>

      {!facts.hasMinimumData ? (
        <div className="tt-psych-coach-v2-context-card tt-psych-coach-v2-context-card--static" data-testid="psychologyCoach.dataGaps">
          <p className="tt-psych-coach-v2-kicker">More data needed</p>
          <p className="tt-psych-coach-v2-body mt-1">
            Coaching needs at least five trades with psychology context in this scope.
          </p>
          {facts.dataGaps.length > 0 ? (
            <ul className="tt-psych-coach-v2-gap-list">
              {facts.dataGaps.map((gap) => (
                <li key={gap}>{gap}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <>
          {coach.doingWell.length > 0 ? (
            <ExpandableSection title="What's working">
              <CompactList items={coach.doingWell} />
            </ExpandableSection>
          ) : null}
          {coach.watchItems.length > 0 ? (
            <ExpandableSection title="What to watch">
              <CompactList items={coach.watchItems} />
            </ExpandableSection>
          ) : null}
          {facts.behavioralPatterns.length > 0 ? (
            <ExpandableSection title="Behavioral patterns">
              <ul className="tt-psych-coach-v2-context-patterns">
                {facts.behavioralPatterns.slice(0, 4).map((item) => (
                  <li key={item.id}>
                    <p className="text-xs font-semibold text-[color:var(--tt-text)]">
                      {item.headline}
                    </p>
                    <p className="tt-psych-coach-v2-context-pattern-detail mt-0.5">
                      {item.detail}
                    </p>
                  </li>
                ))}
              </ul>
            </ExpandableSection>
          ) : null}
          {coach.recommendations.length > 0 ? (
            <ExpandableSection title="Possible actions" testId="psychologyCoach.recommendations">
              <CompactList items={coach.recommendations} accent />
            </ExpandableSection>
          ) : null}
        </>
      )}
    </aside>
  )
}

function ExpandableSection({
  title,
  children,
  testId,
}: {
  title: string
  children: ReactNode
  testId?: string
}) {
  return (
    <details className="tt-psych-coach-v2-context-card tt-psych-coach-v2-context-card--expandable" data-testid={testId}>
      <summary className="tt-psych-coach-v2-context-summary">
        <span>{title}</span>
        <ChevronDown className="tt-psych-coach-v2-context-chevron" aria-hidden />
      </summary>
      <div className="tt-psych-coach-v2-context-expand-body">{children}</div>
    </details>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="tt-psych-coach-v2-stat-label">{label}</dt>
      <dd className="tt-psych-coach-v2-stat-value">{value}</dd>
    </div>
  )
}

function CompactList({ items, accent }: { items: string[]; accent?: boolean }) {
  return (
    <ul
      className={
        accent
          ? "tt-psych-coach-v2-context-bullets tt-psych-coach-v2-context-bullets--accent"
          : "tt-psych-coach-v2-context-bullets"
      }
    >
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}