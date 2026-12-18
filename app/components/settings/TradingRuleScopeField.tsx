"use client"

import {
  TRADING_RULE_SCOPE_OPTIONS,
  type TradingRuleScope,
} from "@/lib/analytics/tradingPreferences"
import SettingsTradingRulesField from "@/app/components/settings/SettingsTradingRulesField"
import {
  tradingRulesChrome,
  type TradingRulesPresentation,
} from "@/lib/settings/tradingRulesSettingsChrome"

type Props = {
  label?: string
  description?: string
  value: TradingRuleScope
  disabled?: boolean
  presentation?: TradingRulesPresentation
  onChange: (value: TradingRuleScope) => void
}

export default function TradingRuleScopeField({
  label = "Applies To",
  description = "All Accounts Combined adds trades across accounts before checking the rule. Per Account checks each account on its own.",
  value,
  disabled,
  presentation = "legacy",
  onChange,
}: Props) {
  const chrome = tradingRulesChrome(presentation)
  const select = (
    <select
      className={chrome.input}
      disabled={disabled}
      value={value}
      onChange={(event) => onChange(event.target.value as TradingRuleScope)}
    >
      {TRADING_RULE_SCOPE_OPTIONS.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  )

  if (presentation === "settings-v2") {
    return (
      <SettingsTradingRulesField
        label={label}
        description={description ?? ""}
        infoKey="tradingRuleScope"
        nested
      >
        {select}
      </SettingsTradingRulesField>
    )
  }

  return (
    <label className="block space-y-2">
      <span className="block text-xs font-medium text-gray-300">{label}</span>
      {description ? (
        <span className="block text-xs leading-5 text-gray-500">{description}</span>
      ) : null}
      {select}
    </label>
  )
}
