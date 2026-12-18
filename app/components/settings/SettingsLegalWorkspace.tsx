"use client"

import SettingsSupportActionRow from "@/app/components/settings/SettingsSupportActionRow"
import {
  SETTINGS_V2_BODY_MUTED,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD,
  SETTINGS_V2_LIST,
  SETTINGS_V2_STACK,
  SETTINGS_V2_FORM_STACK_COMFORTABLE,
} from "@/app/components/settings/settingsV2Chrome"
import { SETTINGS_LEGAL_DESTINATIONS } from "@/lib/settings/settingsSupportLegalDestinations"

export default function SettingsLegalWorkspace() {
  return (
    <div
      className={`${SETTINGS_V2_STACK} ${SETTINGS_V2_FORM_STACK_COMFORTABLE}`}
      data-testid="settings.legal"
    >
      <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}>
        <p className={`${SETTINGS_V2_BODY_MUTED} mb-4`}>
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