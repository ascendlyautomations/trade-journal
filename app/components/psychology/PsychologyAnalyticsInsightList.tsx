"use client"

import { useState } from "react"
import { AlertTriangle, LineChart, Sparkles } from "lucide-react"
import HelpHint from "@/app/components/ui/HelpHint"
import type {
  PsychologyAnalyticsSection,
  PsychologyInsightCard,
} from "@/lib/psychology/reports/types"
import { psychologyInsightsDisclaimerText } from "./PsychologyAnalyticsOverview"
import PsychologyAnalyticsInsightsEmptyState from "./PsychologyAnalyticsInsightsEmptyState"
import type { PsychologyInsightsUnlockProgress } from "@/lib/psychology/unlockProgress"
import type { PsychologyAnalyticsReport, PsychologyReportTrade } from "@/lib/psychology/reports/types"
import PsychologyAnalyticsSectionExpandButton from "./PsychologyAnalyticsSectionExpandButton"

type Props = {
  insightCards: readonly PsychologyInsightCard[]
  behavioralPatternCards: readonly PsychologyInsightCard[]
  comparisonSections: readonly PsychologyAnalyticsSection[]
  unlock?: PsychologyInsightsUnlockProgress
  report?: PsychologyAnalyticsReport
  journalTrades?: readonly PsychologyReportTrade[]
}

const MIN_TRADES = 5
const DEFAULT_VISIBLE_INSIGHTS = 3

function iconFor(card: PsychologyInsightCard) {
  if (card.category === "afterLosses" || card.category === "discipline") {
    return AlertTriangle
  }
  if (card.category === "combined" || card.category === "conviction") {
    return LineChart
  }
  return Sparkles
}

function toneClass(reliability: PsychologyInsightCard["reliability"]) {
  if (reliability === "strong" || reliability === "developing") {
    return "tt-psych-v2-insight-row--positive"
  }
  if (reliability === "earlySignal") {
    return "tt-psych-v2-insight-row--watch"
  }
  return ""
}

function cardOverlapsComparison(
  card: PsychologyInsightCard,
  sections: readonly PsychologyAnalyticsSection[]
): boolean {
  for (const section of sections) {
    if (!section.groups.some((g) => g.metrics.tradeCount >= MIN_TRADES)) continue
    if (card.id === section.id || card.id.startsWith(`${section.id}.`)) return true
    if (card.sectionTitle.trim().toLowerCase() === section.title.trim().toLowerCase()) {
      return true
    }
  }
  return false
}

export default function PsychologyAnalyticsInsightList({
  insightCards,
  behavioralPatternCards,
  comparisonSections,
  unlock,
  report,
  journalTrades = [],
}: Props) {
  const [expanded, setExpanded] = useState(false)
  const headlines = new Set<string>()
  const items: PsychologyInsightCard[] = []

  for (const card of insightCards) {
    if (cardOverlapsComparison(card, comparisonSections)) continue
    const key = card.headline.trim().toLowerCase()
    if (headlines.has(key)) continue
    headlines.add(key)
    items.push(card)
  }

  for (const card of behavioralPatternCards) {
    const key = card.headline.trim().toLowerCase()
    if (headlines.has(key)) continue
    headlines.add(key)
    items.push(card)
  }

  if (items.length === 0 && unlock && report) {
    return (
      <PsychologyAnalyticsInsightsEmptyState
        unlock={unlock}
        report={report}
        journalTrades={journalTrades}
      />
    )
  }

  if (items.length === 0) {
    return null
  }

  const hasMore = items.length > DEFAULT_VISIBLE_INSIGHTS
  const visibleItems = expanded ? items : items.slice(0, DEFAULT_VISIBLE_INSIGHTS)

  return (
    <section
      className="tt-psych-v2-analytics-section"
      data-testid="psychologyAnalytics.insights"
    >
      <div className="tt-psych-v2-section-head">
        <h2 className="tt-psych-v2-section-title">Insights &amp; patterns</h2>
        <span data-testid="psychologyAnalytics.insights.info">
          <HelpHint body={psychologyInsightsDisclaimerText()} className="shrink-0" />
        </span>
      </div>
      <ul className="tt-psych-v2-insight-rows">
        {visibleItems.map((card) => {
          const Icon = iconFor(card)
          return (
            <li
              key={card.id}
              className={`tt-psych-v2-insight-row ${toneClass(card.reliability)}`}
            >
              <span className="tt-psych-v2-insight-row-icon" aria-hidden>
                <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="tt-psych-v2-insight-row-kicker">{card.sectionTitle}</p>
                <p className="tt-psych-v2-insight-row-headline">{card.headline}</p>
                <p className="tt-psych-v2-insight-row-detail">{card.detail}</p>
              </div>
            </li>
          )
        })}
      </ul>
      {hasMore ? (
        <PsychologyAnalyticsSectionExpandButton
          expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          moreLabel="See more insights"
          lessLabel="Show less"
          testId="psychologyAnalytics.insights.expand"
        />
      ) : null}
    </section>
  )
}