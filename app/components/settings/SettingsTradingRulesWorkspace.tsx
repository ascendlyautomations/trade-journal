"use client"

import TradingAnalyticsPreferencesSection from "@/app/components/settings/TradingAnalyticsPreferencesSection"
import type { TradingRulesDraftApi } from "@/app/components/settings/tradingRulesDraft"
import {
  SETTINGS_V2_PAGE_STACK,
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
      className={SETTINGS_V2_PAGE_STACK}
      data-testid="settings.trading-rules"
    >
      <TradingAnalyticsPreferencesSection
        userId={userId}
        presentation="settings-v2"
        onDraftApiChange={onDraftApiChange}
      />
    </div>
  )
}