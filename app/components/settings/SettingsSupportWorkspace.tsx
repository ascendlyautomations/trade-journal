"use client"

import BugReportModal from "@/app/components/BugReportModal"
import SettingsSupportActionRow from "@/app/components/settings/SettingsSupportActionRow"
import {
  SETTINGS_V2_CARD,
  SETTINGS_V2_GROUP_DESC,
  SETTINGS_V2_GROUP_TITLE,
  SETTINGS_V2_LIST,
  SETTINGS_V2_STACK,
} from "@/app/components/settings/settingsV2Chrome"
import { SETTINGS_SUPPORT_DESTINATIONS } from "@/lib/settings/settingsSupportLegalDestinations"
import { useState } from "react"

type Props = {
  onOpenReview: () => void
}

export default function SettingsSupportWorkspace({ onOpenReview }: Props) {
  const [bugReportOpen, setBugReportOpen] = useState(false)

  return (
    <div className={SETTINGS_V2_STACK} data-testid="settings.support">
      <section className={`${SETTINGS_V2_CARD} space-y-4 p-5`}>
        <h3 className={SETTINGS_V2_GROUP_TITLE}>Help & support</h3>
        <p className={SETTINGS_V2_GROUP_DESC}>
          Get help, send feedback, or report an issue. Support does not include broker credentials,
          payment card numbers, or access tokens in bug reports.
        </p>
        <ul className={SETTINGS_V2_LIST}>
          {SETTINGS_SUPPORT_DESTINATIONS.map((row) => {
            if (row.kind === "link") {
              return (
                <SettingsSupportActionRow
                  key={row.id}
                  title={row.title}
                  description={row.description}
                  href={row.href}
                  newTab={row.newTab}
                />
              )
            }
            if (row.action === "bug-report") {
              return (
                <SettingsSupportActionRow
                  key={row.id}
                  title={row.title}
                  description={row.description}
                  onAction={() => setBugReportOpen(true)}
                />
              )
            }
            return (
              <SettingsSupportActionRow
                key={row.id}
                title={row.title}
                description={row.description}
                onAction={onOpenReview}
              />
            )
          })}
        </ul>
      </section>
      <BugReportModal open={bugReportOpen} onClose={() => setBugReportOpen(false)} />
    </div>
  )
}