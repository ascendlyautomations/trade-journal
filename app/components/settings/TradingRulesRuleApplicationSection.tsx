"use client"

import SettingsTradingRulesField from "@/app/components/settings/SettingsTradingRulesField"
import SettingsV2Toggle from "@/app/components/settings/SettingsV2Toggle"
import { TRADING_RULES_FIELD_INFO } from "@/lib/analytics/tradingRulesFieldInfo"
import type { TradingPreferenceGlobal } from "@/lib/analytics/tradingPreferences"
import { SETTINGS_TRADING_RULES_RULE_APPLICATION_SECTION_ID } from "@/lib/settings/settingsHash"
import {
  tradingRulesChrome,
  type TradingRulesPresentation,
} from "@/lib/settings/tradingRulesSettingsChrome"

type Props = {
  presentation: TradingRulesPresentation
  prefs: TradingPreferenceGlobal
  saving: boolean
  disabled: boolean
  premiumLocked?: boolean
  /** Render without outer section heading (top template row). */
  embedded?: boolean
  onChange: (applyRulesToPastTrades: boolean) => void
}

export default function TradingRulesRuleApplicationSection({
  presentation,
  prefs,
  saving,
  disabled,
  premiumLocked = false,
  embedded = false,
  onChange,
}: Props) {
  const chrome = tradingRulesChrome(presentation)
  const copy = TRADING_RULES_FIELD_INFO.applyRulesToPastTrades
  const toggleDisabled = disabled || saving || premiumLocked

  const fieldBody =
    presentation === "settings-v2" ? (
      <SettingsTradingRulesField
        label={copy.title}
        description={copy.body}
        infoKey="applyRulesToPastTrades"
        controlInline
      >
        <SettingsV2Toggle
          label={copy.title}
          checked={prefs.applyRulesToPastTrades}
          disabled={toggleDisabled}
          compact
          hideLabel
          onChange={onChange}
        />
      </SettingsTradingRulesField>
    ) : (
      <label className={chrome.checkboxRow}>
        <input
          type="checkbox"
          disabled={toggleDisabled}
          checked={prefs.applyRulesToPastTrades}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>
          <span className="font-medium text-white">{copy.title}</span>
          <span className={`mt-1 block ${chrome.bodyMuted}`}>{copy.body}</span>
        </span>
      </label>
    )

  if (embedded && presentation === "settings-v2") {
    return (
      <div
        id={SETTINGS_TRADING_RULES_RULE_APPLICATION_SECTION_ID}
        className="tt-settings-v2-trading-rules-rule-application-embedded min-w-0"
        data-testid="settings.tradingRules.ruleApplication"
      >
        {fieldBody}
        {premiumLocked ? (
          <p className={`mt-2 ${chrome.bodyMuted}`}>
            TraxPro is required to score past trades with your current rules.
          </p>
        ) : null}
      </div>
    )
  }

  if (presentation === "settings-v2") {
    return (
      <section
        id={SETTINGS_TRADING_RULES_RULE_APPLICATION_SECTION_ID}
        className={`${chrome.section} ${chrome.panelSection}`}
        data-testid="settings.tradingRules.ruleApplication"
      >
        <h3 className={chrome.sectionTitle}>Rule application</h3>
        <div className={chrome.sectionFields}>
          {fieldBody}
          {premiumLocked ? (
            <p className={`mt-2 ${chrome.bodyMuted}`}>
              TraxPro is required to score past trades with your current rules.
            </p>
          ) : null}
        </div>
      </section>
    )
  }

  return (
    <section
      id={SETTINGS_TRADING_RULES_RULE_APPLICATION_SECTION_ID}
      className={chrome.section}
      data-testid="settings.tradingRules.ruleApplication"
    >
      <h3 className={chrome.sectionTitle}>Rule application</h3>
      <div className={chrome.sectionFields}>
        {fieldBody}
        {premiumLocked ? (
          <p className={chrome.bodyMuted}>
            TraxPro is required to score past trades with your current rules.
          </p>
        ) : null}
      </div>
    </section>
  )
}