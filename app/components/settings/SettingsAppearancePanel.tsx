"use client"

import AppearanceSettingsSection from "@/app/components/AppearanceSettingsSection"
import ContextualTourReplayButton from "@/app/components/contextualTour/ContextualTourReplayButton"
import {
  SETTINGS_V2_CARD,
  SETTINGS_V2_FORM_STACK_WIDE,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_STACK,
} from "@/app/components/settings/settingsV2Chrome"

export default function SettingsAppearancePanel() {
  return (
    <div
      className={`${SETTINGS_V2_STACK} ${SETTINGS_V2_FORM_STACK_WIDE}`}
      data-testid="settings.appearance"
    >
      <section className={SETTINGS_V2_CARD}>
        <p className={SETTINGS_V2_GROUP_DESC}>
          New to TradeTraxs? Take a quick tour of Dashboard, Feed, Profile, and
          Settings.
        </p>
        <ContextualTourReplayButton className="tt-settings-v2-btn-primary mt-3 inline-flex px-4 py-2.5 text-sm font-semibold" />
      </section>
      <section
        className={SETTINGS_V2_CARD}
        data-tt-tour-target="settingsAppearance"
      >
        <h3 className={SETTINGS_V2_GROUP_TITLE}>Theme</h3>
        <AppearanceSettingsSection />
      </section>
    </div>
  )
}