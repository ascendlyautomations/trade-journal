"use client"

import { Info } from "lucide-react"
import { useId, useState } from "react"

type Props = {
  fieldLabel: string
  hint: string
}

export default function TradingRulesFieldInfoTrigger({ fieldLabel, hint }: Props) {
  const popoverId = useId()
  const [pinned, setPinned] = useState(false)

  return (
    <span
      className="tt-settings-v2-trading-rules-info"
      data-pinned={pinned ? "true" : "false"}
    >
      <button
        type="button"
        className="tt-settings-v2-info-icon-btn"
        aria-expanded={pinned}
        aria-controls={popoverId}
        aria-label={`About ${fieldLabel}`}
        title={hint}
        onClick={() => setPinned((open) => !open)}
      >
        <Info className="size-3.5" strokeWidth={2.25} aria-hidden />
      </button>
      <span
        id={popoverId}
        role="tooltip"
        className="tt-settings-v2-trading-rules-info-popover"
      >
        {hint}
      </span>
    </span>
  )
}