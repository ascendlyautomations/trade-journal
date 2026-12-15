"use client"

import type { ScorecardInsight } from "@/lib/scorecard"
import { LineChart, Sparkles } from "lucide-react"
import ScorecardExpandableInsight from "./ScorecardExpandableInsight"

type Props = {
  insights: readonly ScorecardInsight[]
}

function insightIcon(id: ScorecardInsight["id"]) {
  switch (id) {
    case "plan_after_loss":
      return Sparkles
    case "max_r_shortfall":
      return LineChart
    default:
      return Sparkles
  }
}

export default function ScorecardSupportingInsights({ insights }: Props) {
  if (insights.length === 0) return null

  return (
    <div className="tt-scorecard-v2-hero-insights" aria-label="Supporting insights">
      <p className="tt-scorecard-v2-hero-insights-label">Insights</p>
      <ul className="tt-scorecard-v2-hero-insights-list">
        {insights.map((insight, index) => {
          const Icon = insightIcon(insight.id)
          return (
            <li key={`${insight.id}-${index}`} className="tt-scorecard-v2-hero-insight-item">
              <span className="tt-scorecard-v2-hero-insight-icon" aria-hidden>
                <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <ScorecardExpandableInsight
                  text={insight.text}
                  testId={index === 0 ? "scorecard.detail.insight" : undefined}
                  bordered={false}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}