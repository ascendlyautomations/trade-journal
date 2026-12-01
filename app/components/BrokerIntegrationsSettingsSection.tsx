"use client"

import "./brokerIntegrationsLight.css"
import SettingsBrokerIntegrationsWorkspace from "@/app/components/settings/SettingsBrokerIntegrationsWorkspace"

type BrokerIntegrationsSettingsSectionProps = {
  userId?: string
}

/** @deprecated Use SettingsBrokerIntegrationsWorkspace inside Settings V2. */
export default function BrokerIntegrationsSettingsSection({
  userId,
}: BrokerIntegrationsSettingsSectionProps) {
  return <SettingsBrokerIntegrationsWorkspace userId={userId} />
}
