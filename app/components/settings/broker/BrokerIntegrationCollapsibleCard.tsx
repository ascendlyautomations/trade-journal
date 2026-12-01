"use client"

import { useState, type ReactNode } from "react"
import { SETTINGS_V2_CARD, SETTINGS_V2_GROUP_DESC } from "@/app/components/settings/settingsV2Chrome"

type Props = {
  testId: string
  title: string
  summary: string
  defaultExpanded?: boolean
  children: ReactNode
}

export default function BrokerIntegrationCollapsibleCard({
  testId,
  title,
  summary,
  defaultExpanded = false,
  children,
}: Props) {
  const [expanded, setExpanded] = useState(defaultExpanded)

  return (
    <article className={SETTINGS_V2_CARD} data-testid={testId}>
      <button
        type="button"
        className="tt-settings-v2-broker-card-trigger"
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
      >
        <span className="min-w-0 flex-1 text-left">
          <span className="tt-settings-v2-list-row-title block">{title}</span>
          <span className={`${SETTINGS_V2_GROUP_DESC} mt-0.5 block`}>{summary}</span>
        </span>
        <span className="tt-settings-v2-broker-chevron" aria-hidden>
          {expanded ? "▴" : "▾"}
        </span>
      </button>
      {expanded ? <div className="mt-4 min-w-0">{children}</div> : null}
    </article>
  )
}