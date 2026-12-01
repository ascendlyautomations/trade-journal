"use client"

import {
  settingsSectionDescriptionForTab,
  settingsSectionTitleForTab,
} from "@/lib/settings/settingsNavConfig"
import type { SettingsTabId } from "@/lib/settings/settingsHash"

type Props = {
  tab: SettingsTabId
  className?: string
}

export default function SettingsV2SectionHeader({ tab, className = "" }: Props) {
  return (
    <header className={`max-md:hidden ${className}`.trim()}>
      <h2 className="tt-settings-v2-section-heading">
        {settingsSectionTitleForTab(tab)}
      </h2>
      <p className="tt-settings-v2-section-lede">
        {settingsSectionDescriptionForTab(tab)}
      </p>
    </header>
  )
}