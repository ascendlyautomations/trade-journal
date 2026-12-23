"use client"

import Link from "next/link"
import type { PsychologyCoachSummary } from "@/lib/psychology/reports/coach"

type PsychologySummarySectionProps = {
  summary: PsychologyCoachSummary
  coachHref?: string
  showCoachLink?: boolean
  /** Analytics page shows actions only. Written reports keep the fuller summary. */
  recommendationsOnly?: boolean
  variant?: "legacy" | "v2"
}

export default function PsychologySummarySection({
  summary,
  coachHref = "/psychology/coach",
  showCoachLink = true,
  recommendationsOnly = false,
  variant = "legacy",
}: PsychologySummarySectionProps) {
  if (recommendationsOnly && summary.recommendations.length === 0) return null

  if (variant === "v2" && recommendationsOnly) {
    return (
      <section
        className="tt-psych-v2-card tt-psych-v2-recommendations-card"
        data-testid="psychologyCoach.summary"
      >
        <h2 className="tt-psych-v2-section-title m-0">Recommendations</h2>
        <ul className="tt-psych-v2-recommendation-list">
          {summary.recommendations.map((item) => (
            <li key={item} className="tt-psych-v2-recommendation-row">
              {item}
            </li>
          ))}
        </ul>
      </section>
    )
  }

  const shellClass =
    variant === "v2"
      ? "tt-psych-v2-card"
      : "rounded-xl border border-white/10 bg-white/5 p-4 max-lg:p-3"
  const titleClass =
    variant === "v2" ? "tt-psych-v2-section-title text-base" : "text-lg font-bold text-white"

  return (
    <section className={shellClass} data-testid="psychologyCoach.summary">
      <h2 className={titleClass}>
        {recommendationsOnly ? "Recommendations" : summary.title}
      </h2>
      {!recommendationsOnly && summary.overview ? (
        <p className="mt-2 text-sm text-gray-300">{summary.overview}</p>
      ) : null}

      {!recommendationsOnly && summary.doingWell.length > 0 ? (
        <Bullets title="What You're Doing Well" items={summary.doingWell} tone="text-emerald-400" />
      ) : null}
      {!recommendationsOnly && summary.watchItems.length > 0 ? (
        <Bullets title="What to Watch" items={summary.watchItems} tone="text-amber-400" />
      ) : null}
      {summary.recommendations.length > 0 ? (
        <Bullets
          title="Possible Guardrails"
          items={summary.recommendations}
          tone="text-blue-400"
        />
      ) : null}

      {showCoachLink ? (
        <Link
          href={coachHref}
          className="mt-4 flex w-full items-center justify-center rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-600"
        >
          Open Psychology Coach
        </Link>
      ) : null}
    </section>
  )
}

function Bullets({
  title,
  items,
  tone,
}: {
  title: string
  items: string[]
  tone: string
}) {
  return (
    <div className="mt-4">
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      <ul className="mt-2 space-y-1.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-sm text-gray-400">
            <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${tone} bg-current`} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
