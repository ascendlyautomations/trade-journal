"use client"

import TradingAnalyticsPreferencesSection from "@/app/components/settings/TradingAnalyticsPreferencesSection"
import type { TradingRulesDraftApi } from "@/app/components/settings/tradingRulesDraft"
import SettingsV2SectionHeader from "@/app/components/settings/SettingsV2SectionHeader"
import {
  SETTINGS_V2_FORM_STACK_WIDE,
  SETTINGS_V2_STACK,
} from "@/app/components/settings/settingsV2Chrome"

type Props = {
  userId?: string
  onDraftApiChange?: (api: TradingRulesDraftApi | null) => void
}

export default function SettingsTradingRulesWorkspace({
  userId,
  onDraftApiChange,
}: Props) {
  return (
    <div
      className={`${SETTINGS_V2_STACK} ${SETTINGS_V2_FORM_STACK_WIDE}`}
      data-testid="settings.trading-rules"
    >
      <SettingsV2SectionHeader tab="trading-analytics" />
      <TradingAnalyticsPreferencesSection
        userId={userId}
        presentation="settings-v2"
        onDraftApiChange={onDraftApiChange}
      />
    </div>
  )
}