"use client"

import { ChevronDown } from "lucide-react"
import { cn } from "@/app/components/ui"

type Props = {
  expanded: boolean
  onClick: () => void
  moreLabel: string
  lessLabel: string
  testId?: string
}

export default function PsychologyAnalyticsSectionExpandButton({
  expanded,
  onClick,
  moreLabel,
  lessLabel,
  testId,
}: Props) {
  return (
    <div className="tt-psych-v2-section-expand-wrap">
      <button
        type="button"
        className="tt-psych-v2-section-expand-btn"
        onClick={onClick}
        aria-expanded={expanded}
        data-testid={testId}
      >
        <span>{expanded ? lessLabel : moreLabel}</span>
        <ChevronDown
          className={cn("tt-psych-v2-section-expand-chevron", expanded && "is-expanded")}
          strokeWidth={2}
          aria-hidden
        />
      </button>
    </div>
  )
}