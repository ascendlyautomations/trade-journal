"use client"

import { useId, useState, type ReactNode } from "react"
import type { TradingRulesFieldInfoKey } from "@/lib/analytics/tradingRulesFieldInfo"
import { TRADING_RULES_FIELD_INFO } from "@/lib/analytics/tradingRulesFieldInfo"
import {
  SETTINGS_V2_GROUP,
  SETTINGS_V2_HELP,
  SETTINGS_V2_LABEL,
} from "@/app/components/settings/settingsV2Chrome"

type Props = {
  label: string
  description: string
  infoKey?: TradingRulesFieldInfoKey
  /** Wide controls (chips, multi-button rows) span both grid columns on desktop. */
  spanFull?: boolean
  children: ReactNode
}

export default function SettingsTradingRulesField({
  label,
  description,
  infoKey,
  spanFull = false,
  children,
}: Props) {
  const [infoOpen, setInfoOpen] = useState(false)
  const panelId = useId()
  const infoBody = infoKey ? TRADING_RULES_FIELD_INFO[infoKey]?.body : null
  const hint = infoBody ?? description

  return (
    <div
      className={`${SETTINGS_V2_GROUP} tt-settings-v2-trading-rules-field${spanFull ? " tt-settings-v2-trading-rules-field--span-full" : ""}`}
    >
      <div className="flex items-start gap-2">
        <span className={`${SETTINGS_V2_LABEL} flex-1`}>{label}</span>
        {hint ? (
          <button
            type="button"
            className="tt-settings-v2-info-btn shrink-0"
            aria-expanded={infoOpen}
            aria-controls={panelId}
            onClick={() => setInfoOpen((open) => !open)}
          >
            Info
          </button>
        ) : null}
      </div>
      {infoOpen && hint ? (
        <p id={panelId} className={`${SETTINGS_V2_HELP} mt-1.5`}>
          {hint}
        </p>
      ) : null}
      <div className="mt-1.5">{children}</div>
    </div>
  )
}