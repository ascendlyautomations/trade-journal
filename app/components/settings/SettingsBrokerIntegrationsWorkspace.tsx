"use client"

import { useMemo } from "react"
import TradovateIntegrationSettingsSection from "@/app/components/TradovateIntegrationSettingsSection"
import RithmicIntegrationSettingsSection from "@/app/components/RithmicIntegrationSettingsSection"
import BrokerIntegrationsDisclaimer from "@/app/components/settings/broker/BrokerIntegrationsDisclaimer"
import BrokerIntegrationsComingSoon from "@/app/components/settings/broker/BrokerIntegrationsComingSoon"
import BrokerIntegrationCollapsibleCard from "@/app/components/settings/broker/BrokerIntegrationCollapsibleCard"
import {
  SETTINGS_V2_CARD,
  SETTINGS_V2_FORM_STACK_WIDE,
  SETTINGS_V2_STACK,
} from "@/app/components/settings/settingsV2Chrome"

type Props = {
  userId?: string
}

export default function SettingsBrokerIntegrationsWorkspace({ userId }: Props) {
  const tradovateSummary = useMemo(
    () => "Connect Tradovate logins, link accounts, and import trades on demand.",
    []
  )
  const rithmicSummary = useMemo(
    () =>
      "Available when enabled for your environment. Uses the same link and import contracts as Tradovate.",
    []
  )

  return (
    <div
      className={`${SETTINGS_V2_STACK} ${SETTINGS_V2_FORM_STACK_WIDE}`}
      data-testid="settings.broker-integrations"
    >
      <section className={SETTINGS_V2_CARD}>
        <BrokerIntegrationsDisclaimer />
      </section>

      <BrokerIntegrationCollapsibleCard
        testId="brokerIntegrations.section.tradovate"
        title="Tradovate"
        summary={tradovateSummary}
      >
        <TradovateIntegrationSettingsSection userId={userId} presentation="settings-v2" />
      </BrokerIntegrationCollapsibleCard>

      <BrokerIntegrationCollapsibleCard
        testId="brokerIntegrations.section.rithmic"
        title="Rithmic"
        summary={rithmicSummary}
      >
        <RithmicIntegrationSettingsSection userId={userId} presentation="settings-v2" />
      </BrokerIntegrationCollapsibleCard>

      <BrokerIntegrationsComingSoon />
    </div>
  )
}