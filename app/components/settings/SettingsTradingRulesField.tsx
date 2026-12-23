"use client"

import type { ReactNode } from "react"
import type { TradingRulesFieldInfoKey } from "@/lib/analytics/tradingRulesFieldInfo"
import { TRADING_RULES_FIELD_INFO } from "@/lib/analytics/tradingRulesFieldInfo"
import TradingRulesFieldInfoTrigger from "@/app/components/settings/TradingRulesFieldInfoTrigger"
import { SETTINGS_V2_GROUP } from "@/app/components/settings/settingsV2Chrome"

type Props = {
  label: string
  description: string
  infoKey?: TradingRulesFieldInfoKey
  /** Wide controls (chips, multi-button rows) span both grid columns on desktop. */
  spanFull?: boolean
  /** Tighter row for scope selectors nested under a rule. */
  nested?: boolean
  /** Label + control on one row (e.g. toggles). Description renders below. */
  controlInline?: boolean
  children: ReactNode
}

export default function SettingsTradingRulesField({
  label,
  description,
  infoKey,
  spanFull = false,
  nested = false,
  controlInline = false,
  children,
}: Props) {
  const infoBody = infoKey ? TRADING_RULES_FIELD_INFO[infoKey]?.body : null
  const hint = infoBody ?? description

  return (
    <div
      className={`${SETTINGS_V2_GROUP} tt-settings-v2-trading-rules-field${spanFull ? " tt-settings-v2-trading-rules-field--span-full" : ""}${nested ? " tt-settings-v2-trading-rules-field--nested" : ""}${controlInline ? " tt-settings-v2-trading-rules-field--control-inline" : ""}`}
    >
      {controlInline ? (
        <>
          <div className="tt-settings-v2-trading-rules-label-row tt-settings-v2-trading-rules-label-row--inline">
            <div className="tt-settings-v2-trading-rules-label-inline-text min-w-0 flex-1">
              <span className="tt-settings-v2-trading-rules-label">{label}</span>
              {hint ? (
                <TradingRulesFieldInfoTrigger fieldLabel={label} hint={hint} />
              ) : null}
            </div>
            <div className="tt-settings-v2-trading-rules-control shrink-0">{children}</div>
          </div>
          {description ? (
            <p className="tt-settings-v2-trading-rules-field-desc">{description}</p>
          ) : null}
        </>
      ) : (
        <>
          <div className="tt-settings-v2-trading-rules-label-row">
            <span className="tt-settings-v2-trading-rules-label">{label}</span>
            {hint ? <TradingRulesFieldInfoTrigger fieldLabel={label} hint={hint} /> : null}
          </div>
          <div className="tt-settings-v2-trading-rules-control">{children}</div>
        </>
      )}
    </div>
  )
}