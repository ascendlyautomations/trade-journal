"use client"

import SettingsSupportActionRow from "@/app/components/settings/SettingsSupportActionRow"
import {
  SETTINGS_V2_CARD,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_LIST,
  SETTINGS_V2_STACK,
} from "@/app/components/settings/settingsV2Chrome"
import { SETTINGS_LEGAL_DESTINATIONS } from "@/lib/settings/settingsSupportLegalDestinations"

export default function SettingsLegalWorkspace() {
  return (
    <div className={SETTINGS_V2_STACK} data-testid="settings.legal">
      <section className={`${SETTINGS_V2_CARD} space-y-4 p-5`}>
        <h3 className={SETTINGS_V2_GROUP_TITLE}>Legal</h3>
        <p className={SETTINGS_V2_GROUP_DESC}>
          Review our policies and terms. TradeTraxs does not execute trades or provide personalized
          financial advice.
        </p>
        <ul className={SETTINGS_V2_LIST}>
          {SETTINGS_LEGAL_DESTINATIONS.map((row) => (
            <SettingsSupportActionRow
              key={row.id}
              title={row.title}
              description={row.description}
              href={row.href}
              newTab={row.newTab}
            />
          ))}
        </ul>
      </section>
    </div>
  )
}