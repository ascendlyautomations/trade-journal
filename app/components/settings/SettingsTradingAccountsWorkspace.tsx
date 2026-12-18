"use client"

import TradingAccountsSettingsSection from "@/app/components/TradingAccountsSettingsSection"
import CopyTradingGroupsSection from "@/app/components/CopyTradingGroupsSection"
import { SETTINGS_COPY_TRADING_SECTION_ID } from "@/lib/settings/settingsHash"
import {
  SETTINGS_V2_FORM_STACK_WIDE,
  SETTINGS_V2_STACK,
} from "@/app/components/settings/settingsV2Chrome"

type Props = {
  userId: string | undefined
  isPro: boolean
  isProForCopyTrading: boolean
}

export default function SettingsTradingAccountsWorkspace({
  userId,
  isPro,
  isProForCopyTrading,
}: Props) {
  return (
    <div
      className={`${SETTINGS_V2_STACK} ${SETTINGS_V2_FORM_STACK_WIDE}`}
      data-testid="settings.trading-accounts"
    >
      <TradingAccountsSettingsSection
        userId={userId}
        isPro={isPro}
        presentation="settings-v2"
      />
      <div
        id={SETTINGS_COPY_TRADING_SECTION_ID}
        className="scroll-mt-24"
        data-testid="settings.copy-trading"
      >
        <CopyTradingGroupsSection
          userId={userId}
          isPro={isProForCopyTrading}
          variant="settings"
          presentation="settings-v2"
        />
      </div>
    </div>
  )
}