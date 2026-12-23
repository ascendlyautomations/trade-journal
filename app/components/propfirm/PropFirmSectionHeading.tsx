"use client"

import type { ReactNode } from "react"
import HelpHint from "@/app/components/ui/HelpHint"

type Props = {
  title: string
  help?: string
  titleId?: string
  trailing?: ReactNode
  className?: string
}

export default function PropFirmSectionHeading({
  title,
  help,
  titleId,
  trailing,
  className = "",
}: Props) {
  return (
    <div
      className={`flex min-w-0 items-start justify-between gap-3 ${className}`}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <h2
          id={titleId}
          className="tt-propfirm-v2-section-heading truncate"
        >
          {title}
        </h2>
        {help ? <HelpHint body={help} className="shrink-0" /> : null}
      </div>
      {trailing ? <div className="shrink-0">{trailing}</div> : null}
    </div>
  )
}