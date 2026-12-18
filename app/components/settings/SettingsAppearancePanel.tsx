"use client"

import AppearanceSettingsSection from "@/app/components/AppearanceSettingsSection"
import ContextualTourReplayButton from "@/app/components/contextualTour/ContextualTourReplayButton"
import {
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_PAGE_GRID,
  SETTINGS_V2_PAGE_GRID_2,
  SETTINGS_V2_PAGE_STACK,
} from "@/app/components/settings/settingsV2Chrome"

export default function SettingsAppearancePanel() {
  return (
    <div className={SETTINGS_V2_PAGE_STACK} data-testid="settings.appearance">
      <div className={`${SETTINGS_V2_PAGE_GRID} ${SETTINGS_V2_PAGE_GRID_2}`}>
        <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}>
          <h3 className={SETTINGS_V2_GROUP_TITLE}>Product tour</h3>
          <p className={SETTINGS_V2_GROUP_DESC}>
            New to TradeTraxs? Take a quick tour of Dashboard, Feed, Profile, and Settings.
          </p>
          <ContextualTourReplayButton className="tt-settings-v2-btn-primary mt-3 inline-flex px-4 py-2.5 text-sm font-semibold" />
        </section>
        <section
          className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}
          data-tt-tour-target="settingsAppearance"
        >
          <h3 className={SETTINGS_V2_GROUP_TITLE}>Theme</h3>
          <p className={SETTINGS_V2_GROUP_DESC}>
            Dark, light, TradeTraxs OG, or a custom palette. Applies to web only.
          </p>
          <AppearanceSettingsSection />
        </section>
      </div>
    </div>
  )
}