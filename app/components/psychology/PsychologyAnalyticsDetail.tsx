"use client"

import { useEffect, useRef, useState } from "react"
import PsychologyCoachEntryLink from "./PsychologyCoachEntryLink"
import PsychologySummarySection from "./PsychologySummarySection"
import PsychologyAnalyticsOverview, {
  psychologyInsightsDisclaimerText,
} from "./PsychologyAnalyticsOverview"
import type { PsychologyInsightCard } from "@/lib/psychology/reports/types"
import type { ScopePsychologyTradeMetrics } from "@/lib/psychology/scopePsychologyTradeMetrics"
import PsychologyAnalyticsMetricsRow from "./PsychologyAnalyticsMetricsRow"
import type { PsychologyAnalyticsReport } from "@/lib/psychology/reports/types"
import type { PsychologyCoachSummary } from "@/lib/psychology/reports/coach"
import type { TraderDailyCheckIn } from "@/lib/dailyCheckIn/types"
import type { PsychologyReportTrade } from "@/lib/psychology/reports/types"

type PsychologyAnalyticsDetailProps = {
  report: PsychologyAnalyticsReport
  summary: PsychologyCoachSummary | null
  highlightedSectionID?: string | null
  journalTrades?: readonly PsychologyReportTrade[]
  checkIns?: readonly TraderDailyCheckIn[]
  scopeLabel?: string | null
  filterRow?: React.ReactNode
  behavioralPatternCards?: readonly PsychologyInsightCard[]
  scopePsychologyMetrics: ScopePsychologyTradeMetrics
  variant?: "legacy" | "v2"
  coachAction?: React.ReactNode
}

function InsightCardBody({
  card,
  variant,
}: {
  card: PsychologyInsightCard
  variant: "legacy" | "v2"
}) {
  if (variant === "v2") {
    return (
      <article className="tt-psych-v2-insight-card">
        <p className="tt-psych-v2-insight-kicker">{card.sectionTitle}</p>
        <p className="tt-psych-v2-insight-headline">{card.headline}</p>
        <p className="tt-psych-v2-insight-detail">{card.detail}</p>
      </article>
    )
  }
  return (
    <article className="rounded-xl border border-white/10 bg-white/5 p-4 max-md:p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-400">
        {card.sectionTitle}
      </p>
      <p className="mt-1 text-sm font-semibold text-white">{card.headline}</p>
      <p className="mt-1 text-xs text-gray-400">{card.detail}</p>
    </article>
  )
}

export default function PsychologyAnalyticsDetail({
  report,
  summary,
  highlightedSectionID,
  journalTrades = [],
  checkIns = [],
  scopeLabel,
  filterRow,
  behavioralPatternCards = [],
  scopePsychologyMetrics,
  variant = "legacy",
  coachAction,
}: PsychologyAnalyticsDetailProps) {
  const highlightRef = useRef<string | null>(null)
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const insightCards = report.dashboardCards
  const advancedSections = report.sections

  useEffect(() => {
    if (!highlightedSectionID || highlightRef.current === highlightedSectionID) {
      return
    }
    highlightRef.current = highlightedSectionID
    if (advancedSections.some((section) => section.id === highlightedSectionID)) {
      setAdvancedOpen(true)
    }
    const node = document.getElementById(`psych-section-${highlightedSectionID}`)
    node?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [advancedSections, highlightedSectionID])

  const duoInsights =
    variant === "v2" && insightCards.length > 0 && behavioralPatternCards.length > 0

  const rootClass =
    variant === "v2"
      ? "tt-psych-v2-page-stack"
      : "tt-psych-analytics space-y-6 max-md:flex max-md:flex-col max-md:gap-4 max-md:space-y-0"

  return (
    <div className={rootClass} data-testid="psychologyAnalytics.detail">
      {variant === "v2" ? (
        <>
          <div className="max-md:order-2 flex flex-wrap items-center justify-between gap-2">
            {coachAction ?? (
              <PsychologyCoachEntryLink
                variant="v2"
                className="w-full max-md:min-h-11 md:w-auto"
              />
            )}
          </div>

          <div className="max-md:order-1">
            <PsychologyAnalyticsOverview
              report={report}
              journalTrades={journalTrades}
              checkIns={checkIns}
              filterRow={filterRow}
              scopePsychologyMetrics={scopePsychologyMetrics}
              variant="v2"
            />
          </div>

          <div
            className={`max-md:order-5 ${duoInsights ? "tt-psych-v2-insight-grid tt-psych-v2-insight-grid--duo" : ""}`}
          >
            {insightCards.length > 0 ? (
              <section className={duoInsights ? "" : "space-y-2"}>
                <div className="mb-2 flex items-center gap-2">
                  <h2 className="tt-psych-v2-section-title">Insights</h2>
                  <button
                    type="button"
                    className="tt-psych-v2-info-btn"
                    aria-label="About psychology insights"
                    title={psychologyInsightsDisclaimerText()}
                    data-testid="psychologyAnalytics.insights.info"
                  >
                    i
                  </button>
                </div>
                <div className="space-y-2">
                  {insightCards.map((card) => (
                    <InsightCardBody key={card.id} card={card} variant="v2" />
                  ))}
                </div>
              </section>
            ) : (
              <NoInsightPlaceholder variant="v2" />
            )}

            {behavioralPatternCards.length > 0 ? (
              <section
                className={duoInsights ? "" : "space-y-2"}
                data-testid="psychologyAnalytics.behavioralPatterns"
              >
                <h2 className="tt-psych-v2-section-title mb-2">Behavioral patterns</h2>
                <div className="space-y-2">
                  {behavioralPatternCards.map((card) => (
                    <InsightCardBody key={card.id} card={card} variant="v2" />
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          {summary ? (
            <div className="max-md:order-6">
              <PsychologySummarySection
                summary={summary}
                showCoachLink={false}
                recommendationsOnly
                variant="v2"
              />
            </div>
          ) : null}

          {advancedSections.length > 0 ? (
            <section className="tt-psych-v2-card max-md:order-7 space-y-3">
              <button
                type="button"
                className="tt-psych-v2-advanced-toggle"
                onClick={() => setAdvancedOpen((open) => !open)}
                aria-expanded={advancedOpen}
                data-testid="psychologyAnalytics.advancedToggle"
              >
                <span>
                  <span className="tt-psych-v2-section-title block">Advanced analytics</span>
                  <span className="text-xs text-[color:var(--tt-text-muted)]">
                    Both sides of each comparison
                  </span>
                </span>
                <span className="text-sm font-semibold text-[color:var(--tt-accent)]">
                  {advancedOpen ? "Hide" : "Show"}
                </span>
              </button>

              {advancedOpen ? (
                <div className="tt-psych-v2-advanced-grid pt-1">
                  {advancedSections.map((section) => (
                    <section
                      key={section.id}
                      id={`psych-section-${section.id}`}
                      className="scroll-mt-28 min-w-0 space-y-2"
                    >
                      <div>
                        <h3 className="tt-psych-v2-section-title">{section.title}</h3>
                        {section.subtitle ? (
                          <p className="text-xs text-[color:var(--tt-text-muted)]">
                            {section.subtitle}
                          </p>
                        ) : null}
                      </div>

                      {section.groups.length === 0 && section.footnote ? (
                        <p className="text-sm text-[color:var(--tt-text-secondary)]">
                          {section.footnote}
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {section.groups.map((row) => (
                            <PsychologyAnalyticsMetricsRow
                              key={row.id}
                              label={row.label}
                              metrics={row.metrics}
                              highlight={row.highlight}
                              variant="v2"
                            />
                          ))}
                        </div>
                      )}

                      {section.footnote && section.groups.length > 0 ? (
                        <p className="text-xs text-[color:var(--tt-text-muted)]">
                          {section.footnote}
                        </p>
                      ) : null}
                    </section>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}
        </>
      ) : (
        <>
          <div className="max-md:order-3">
            <PsychologyCoachEntryLink />
          </div>

          <div className="max-md:order-1">
            <PsychologyAnalyticsOverview
              report={report}
              journalTrades={journalTrades}
              checkIns={checkIns}
              filterRow={filterRow}
              scopePsychologyMetrics={scopePsychologyMetrics}
              variant="legacy"
            />
          </div>

          <div className="max-md:order-5">
            {insightCards.length > 0 ? (
              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-white">Insights</h2>
                  <button
                    type="button"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/15 text-[11px] font-semibold text-gray-400"
                    aria-label="About psychology insights"
                    title={psychologyInsightsDisclaimerText()}
                    data-testid="psychologyAnalytics.insights.info"
                  >
                    i
                  </button>
                </div>
                <div className="space-y-2">
                  {insightCards.map((card) => (
                    <InsightCardBody key={card.id} card={card} variant="legacy" />
                  ))}
                </div>
              </section>
            ) : (
              <NoInsightPlaceholder variant="legacy" />
            )}
          </div>

          {behavioralPatternCards.length > 0 ? (
            <div
              className="max-md:order-5 space-y-3"
              data-testid="psychologyAnalytics.behavioralPatterns"
            >
              <h2 className="text-base font-semibold text-white">Behavioral patterns</h2>
              <div className="space-y-2">
                {behavioralPatternCards.map((card) => (
                  <InsightCardBody key={card.id} card={card} variant="legacy" />
                ))}
              </div>
            </div>
          ) : null}

          {summary ? (
            <div className="max-md:order-6">
              <PsychologySummarySection
                summary={summary}
                showCoachLink={false}
                recommendationsOnly
                variant="legacy"
              />
            </div>
          ) : null}

          {advancedSections.length > 0 ? (
            <section className="space-y-3 max-md:order-7">
              <button
                type="button"
                className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left max-md:min-h-11 max-md:px-3"
                onClick={() => setAdvancedOpen((open) => !open)}
                aria-expanded={advancedOpen}
                data-testid="psychologyAnalytics.advancedToggle"
              >
                <span>
                  <span className="block text-sm font-semibold text-white">Advanced analytics</span>
                  <span className="block text-xs text-gray-500">
                    Both sides of each comparison
                  </span>
                </span>
                <span className="text-sm text-blue-400">{advancedOpen ? "Hide" : "Show"}</span>
              </button>

              {advancedOpen
                ? advancedSections.map((section) => (
                    <section
                      key={section.id}
                      id={`psych-section-${section.id}`}
                      className="scroll-mt-24 space-y-3"
                    >
                      <div>
                        <h2 className="text-base font-semibold text-white">{section.title}</h2>
                        {section.subtitle ? (
                          <p className="text-xs text-gray-500">{section.subtitle}</p>
                        ) : null}
                      </div>

                      {section.groups.length === 0 && section.footnote ? (
                        <p className="text-sm text-gray-400">{section.footnote}</p>
                      ) : (
                        <div className="space-y-2">
                          {section.groups.map((row) => (
                            <PsychologyAnalyticsMetricsRow
                              key={row.id}
                              label={row.label}
                              metrics={row.metrics}
                              highlight={row.highlight}
                              variant="legacy"
                            />
                          ))}
                        </div>
                      )}

                      {section.footnote && section.groups.length > 0 ? (
                        <p className="text-xs text-gray-500">{section.footnote}</p>
                      ) : null}
                    </section>
                  ))
                : null}
            </section>
          ) : null}
        </>
      )}
    </div>
  )
}

function NoInsightPlaceholder({ variant }: { variant: "legacy" | "v2" }) {
  if (variant === "v2") {
    return (
      <div className="tt-psych-v2-card">
        <p className="tt-psych-v2-section-title">No insight yet</p>
        <p className="mt-1 text-sm text-[color:var(--tt-text-muted)]">
          A comparison appears after each side has at least 8 trades and a real difference in
          results.
        </p>
      </div>
    )
  }
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-4 max-md:p-3">
      <p className="text-sm font-medium text-white">No insight yet</p>
      <p className="mt-1 text-xs text-gray-400">
        A comparison appears after each side has at least 8 trades and a real difference in results.
      </p>
    </div>
  )
}