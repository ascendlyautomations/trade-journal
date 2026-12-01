"use client"

import { useId, useState, type ReactNode } from "react"
import type { TradingRulesFieldInfoKey } from "@/lib/analytics/tradingRulesFieldInfo"
import { TRADING_RULES_FIELD_INFO } from "@/lib/analytics/tradingRulesFieldInfo"
import {
  SETTINGS_V2_GROUP,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_HELP,
  SETTINGS_V2_LABEL,
} from "@/app/components/settings/settingsV2Chrome"

type Props = {
  label: string
  description: string
  infoKey?: TradingRulesFieldInfoKey
  children: ReactNode
}

export default function SettingsTradingRulesField({
  label,
  description,
  infoKey,
  children,
}: Props) {
  const [infoOpen, setInfoOpen] = useState(false)
  const panelId = useId()
  const infoBody = infoKey ? TRADING_RULES_FIELD_INFO[infoKey]?.body : null

  return (
    <div className={SETTINGS_V2_GROUP}>
      <div className="flex items-start gap-2">
        <span className={`${SETTINGS_V2_LABEL} flex-1`}>{label}</span>
        {infoBody ? (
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
      <p className={SETTINGS_V2_GROUP_DESC}>{description}</p>
      {infoOpen && infoBody ? (
        <p id={panelId} className={`${SETTINGS_V2_HELP} mt-2`}>
          {infoBody}
        </p>
      ) : null}
      <div className="mt-2">{children}</div>
    </div>
  )
}