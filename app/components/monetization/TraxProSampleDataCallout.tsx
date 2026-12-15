"use client"

import { FileSearch } from "lucide-react"
import { cn } from "@/app/components/ui"
import { traxProPreviewCalloutClassName } from "@/app/components/monetization/traxProPresentationChrome"
import {
  TRAXPRO_SAMPLE_DATA_TITLE,
  TRAXPRO_PREVIEW_GENERIC_SUBTITLE,
} from "@/lib/monetization/traxProPresentationCopy"

type Props = {
  subtitle?: string
  className?: string
  testId?: string
}

/** Inline sample-data label for ephemeral previews (no active preview session / no exit). */
export default function TraxProSampleDataCallout({
  subtitle = TRAXPRO_PREVIEW_GENERIC_SUBTITLE,
  className,
  testId = "traxpro.sample.callout",
}: Props) {
  return (
    <div
      className={cn(traxProPreviewCalloutClassName, className)}
      role="status"
      data-testid={testId}
    >
      <div className="flex gap-2">
        <FileSearch
          className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--tt-accent)]"
          aria-hidden
        />
        <div className="min-w-0">
          <p className="font-semibold text-[color:var(--tt-text)]">{TRAXPRO_SAMPLE_DATA_TITLE}</p>
          <p className="mt-1 text-[color:var(--tt-text-secondary)]">{subtitle}</p>
        </div>
      </div>
    </div>
  )
}