"use client"

import AppearanceSettingsSection from "@/app/components/AppearanceSettingsSection"
import {
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD_COMPACT,
  SETTINGS_V2_PROFILE_CARD,
  SETTINGS_V2_PROFILE_FORM,
} from "@/app/components/settings/settingsV2Chrome"

export default function SettingsAppearancePanel() {
  return (
    <article
      className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD_COMPACT} ${SETTINGS_V2_PROFILE_CARD} ${SETTINGS_V2_PROFILE_FORM}`}
      data-testid="settings.appearance"
      data-tt-tour-target="settingsAppearance"
    >
      <AppearanceSettingsSection />
    </article>
  )
}