"use client"

import type { PsychologyCoachFacts } from "@/lib/psychology/reports/types"
import { formatPsychologyWinRate, formatPsychologyMoney } from "@/lib/psychology/reports/format"
import { reliabilityLabel } from "@/lib/psychology/reports/metrics"

type Props = {
  facts: PsychologyCoachFacts
}

export default function PsychologyCoachV2Assessment({ facts }: Props) {
  const coach = facts.deterministicCoach
  const { baseline, scopeTradePsychology, tradingRulesCompliance, reportMeta } = facts

  return (
    <section className="tt-psych-coach-v2-stack" data-testid="psychologyCoach.assessment">
      <div className="tt-psych-coach-v2-hero-split">
        <div className="tt-psych-coach-v2-card">
          <p className="tt-psych-coach-v2-kicker">Current focus</p>
          <h2 className="tt-psych-coach-v2-section-title mt-1">Your trading psychology</h2>
          <p className="tt-psych-coach-v2-body mt-2">{coach.overview}</p>
          <p className="mt-3 text-xs text-[color:var(--tt-text-muted)]">
            Sample reliability:{" "}
            <span className="font-semibold text-[color:var(--tt-text-secondary)]">
              {reliabilityLabel(baseline.reliability)}
            </span>
            {" · "}
            {baseline.tradeCount} qualifying trades in scope
          </p>
        </div>

        <div className="tt-psych-coach-v2-card">
          <p className="tt-psych-coach-v2-kicker">Scope snapshot</p>
          <div className="tt-psych-coach-v2-stat-grid mt-3">
            <Stat label="Win rate" value={formatPsychologyWinRate(baseline.winRate)} />
            <Stat
              label="Avg P&L"
              value={
                baseline.averagePnL != null
                  ? formatPsychologyMoney(baseline.averagePnL)
                  : "—"
              }
            />
            <Stat
              label="Matched days"
              value={String(reportMeta.matchedDayCount)}
            />
            <Stat
              label="Psychology coverage"
              value={`${scopeTradePsychology.psychologyCoveragePercent}%`}
            />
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
          </div>
        </div>
      </div>

      {!facts.hasMinimumData ? (
        <DataGapsCard facts={facts} />
      ) : (
        <>
          {(coach.doingWell.length > 0 || coach.watchItems.length > 0) && (
            <div className="tt-psych-coach-v2-duo">
              {coach.doingWell.length > 0 ? (
                <div className="tt-psych-coach-v2-card">
                  <h3 className="tt-psych-coach-v2-section-title">What you&apos;re doing well</h3>
                  <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">
                    Observed patterns in your journal data — correlation, not certainty.
                  </p>
                  <BulletList items={coach.doingWell} />
                </div>
              ) : null}
              {coach.watchItems.length > 0 ? (
                <div className="tt-psych-coach-v2-card">
                  <h3 className="tt-psych-coach-v2-section-title">What to watch</h3>
                  <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">
                    Areas where your results differ across conditions in this scope.
                  </p>
                  <BulletList items={coach.watchItems} />
                </div>
              ) : null}
            </div>
          )}

          {facts.behavioralPatterns.length > 0 ? (
            <div className="tt-psych-coach-v2-card">
              <h3 className="tt-psych-coach-v2-section-title">Behavioral patterns</h3>
              <div className="tt-psych-coach-v2-list mt-2">
                {facts.behavioralPatterns.slice(0, 4).map((item) => (
                  <div key={item.id} className="tt-psych-coach-v2-list-item">
                    <p className="font-medium text-[color:var(--tt-text)]">{item.headline}</p>
                    <p className="mt-0.5 text-xs text-[color:var(--tt-text-muted)]">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {coach.recommendations.length > 0 ? (
            <div className="tt-psych-coach-v2-card" data-testid="psychologyCoach.recommendations">
              <h3 className="tt-psych-coach-v2-section-title">Possible actions</h3>
              <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">
                Coaching interpretation based on your data — verify against your plan before
                changing behavior.
              </p>
              <div className="tt-psych-coach-v2-list">
                {coach.recommendations.map((item) => (
                  <div key={item} className="tt-psych-coach-v2-list-item tt-psych-coach-v2-list-item--accent">
                    {item}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="tt-psych-coach-v2-stat-label">{label}</p>
      <p className="tt-psych-coach-v2-stat-value">{value}</p>
    </div>
  )
}

function BulletList({ items }: { items: string[] }) {
  return (
    <div className="tt-psych-coach-v2-list">
      {items.map((item) => (
        <div key={item} className="tt-psych-coach-v2-list-item">
          {item}
        </div>
      ))}
    </div>
  )
}

function DataGapsCard({ facts }: { facts: PsychologyCoachFacts }) {
  return (
    <div className="tt-psych-coach-v2-card" data-testid="psychologyCoach.dataGaps">
      <h3 className="tt-psych-coach-v2-section-title">More data needed</h3>
      <p className="tt-psych-coach-v2-body mt-2">
        Personalized coaching needs at least five trades with psychology context in this scope.
      </p>
      {facts.dataGaps.length > 0 ? (
        <ul className="tt-psych-coach-v2-gap-list">
          {facts.dataGaps.map((gap) => (
            <li key={gap}>{gap}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}