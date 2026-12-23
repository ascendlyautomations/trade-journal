"use client"

import HelpHint from "@/app/components/ui/HelpHint"

type Props = {
  title: string
  help?: string
  scopeLabel: string
  subtitle?: string
}

export default function ScorecardHeroHeader({ title, help, scopeLabel, subtitle }: Props) {
  return (
    <div className="tt-scorecard-v2-hero-combined-header tt-scorecard-v2-hero-header-row">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <h2 className="tt-scorecard-v2-section-heading">{title}</h2>
          {help ? <HelpHint body={help} className="shrink-0" /> : null}
        </div>
        {subtitle ? (
          <p className="tt-scorecard-v2-section-subtitle tt-scorecard-v2-hero-subtitle-desktop">
            {subtitle}
          </p>
        ) : null}
      </div>
      <p
        className="tt-scorecard-v2-hero-scope-label text-xs text-[color:var(--tt-text-muted)]"
        title="Current filters"
      >
        {scopeLabel}
      </p>
    </div>
  )
}