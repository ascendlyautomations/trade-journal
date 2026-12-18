"use client"

import TradovateIntegrationSettingsSection from "@/app/components/TradovateIntegrationSettingsSection"
import RithmicIntegrationSettingsSection from "@/app/components/RithmicIntegrationSettingsSection"
import BrokerIntegrationsDisclaimer from "@/app/components/settings/broker/BrokerIntegrationsDisclaimer"
import BrokerIntegrationsComingSoon from "@/app/components/settings/broker/BrokerIntegrationsComingSoon"
import BrokerIntegrationProviderSection from "@/app/components/settings/broker/BrokerIntegrationProviderSection"
import {
  SETTINGS_V2_CALLOUT,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD_COMPACT,
  SETTINGS_V2_PROFILE_CARD,
  SETTINGS_V2_PROFILE_FORM,
  SETTINGS_V2_PROFILE_PANEL_SECTION,
} from "@/app/components/settings/settingsV2Chrome"

type Props = {
  userId?: string
}

export default function SettingsBrokerIntegrationsWorkspace({ userId }: Props) {
  return (
    <article
      className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD_COMPACT} ${SETTINGS_V2_PROFILE_CARD} ${SETTINGS_V2_PROFILE_FORM}`}
      data-testid="settings.broker-integrations"
    >
      <div className={SETTINGS_V2_CALLOUT}>
        <BrokerIntegrationsDisclaimer />
      </div>

      <div className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
        <BrokerIntegrationProviderSection
          brand="tradovate"
          title="Tradovate"
          testId="brokerIntegrations.section.tradovate"
        >
          <TradovateIntegrationSettingsSection userId={userId} presentation="settings-v2" />
        </BrokerIntegrationProviderSection>
      </div>

      <div className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
        <BrokerIntegrationProviderSection
          brand="rithmic"
          title="Rithmic"
          testId="brokerIntegrations.section.rithmic"
        >
          <RithmicIntegrationSettingsSection userId={userId} presentation="settings-v2" />
        </BrokerIntegrationProviderSection>
      </div>

      <div className={`${SETTINGS_V2_PROFILE_PANEL_SECTION} border-t-0 pt-2`}>
        <BrokerIntegrationsComingSoon />
      </div>
    </article>
  )
}