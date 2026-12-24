"use client"

import SettingsSupportActionRow from "@/app/components/settings/SettingsSupportActionRow"
import {
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD,
  SETTINGS_V2_LIST,
  SETTINGS_V2_PAGE_STACK,
} from "@/app/components/settings/settingsV2Chrome"
import { SETTINGS_SUPPORT_DESTINATIONS } from "@/lib/settings/settingsSupportLegalDestinations"

export default function SettingsSupportWorkspace() {
  return (
    <div className={SETTINGS_V2_PAGE_STACK} data-testid="settings.support">
      <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}>
        <ul className={`${SETTINGS_V2_LIST} tt-settings-v2-list--support`}>
          {SETTINGS_SUPPORT_DESTINATIONS.map((row) => (
            <SettingsSupportActionRow
              key={row.id}
              title={row.title}
              description={row.description}
              href={row.href}
              newTab={row.newTab}
              icon={row.icon}
            />
          ))}
        </ul>
      </section>
    </div>
  )
}