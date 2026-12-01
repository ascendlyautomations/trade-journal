"use client"

import { SETTINGS_V2_GROUP_DESC } from "@/app/components/settings/settingsV2Chrome"

export default function BrokerIntegrationsDisclaimer() {
  return (
    <p
      className={SETTINGS_V2_GROUP_DESC}
      data-testid="brokerIntegrations.securityDisclaimer"
    >
      TradeTraxs connects to brokers through secure sign-in. Your passwords are not
      saved in TradeTraxs. Connections are used to discover accounts and import
      trades you request—they do not place orders or guarantee real-time
      synchronization.
    </p>
  )
}