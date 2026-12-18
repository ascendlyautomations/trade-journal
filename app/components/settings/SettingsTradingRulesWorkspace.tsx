"use client"

import TradingAnalyticsPreferencesSection from "@/app/components/settings/TradingAnalyticsPreferencesSection"
import type { TradingRulesDraftApi } from "@/app/components/settings/tradingRulesDraft"
type Props = {
  userId?: string
  onDraftApiChange?: (api: TradingRulesDraftApi | null) => void
}

export default function SettingsTradingRulesWorkspace({
  userId,
  onDraftApiChange,
}: Props) {
  return (
    <TradingAnalyticsPreferencesSection
      userId={userId}
      presentation="settings-v2"
      onDraftApiChange={onDraftApiChange}
    />
  )
}