"use client"

import BugReportModal from "@/app/components/BugReportModal"
import SettingsSupportActionRow from "@/app/components/settings/SettingsSupportActionRow"
import {
  SETTINGS_V2_BODY_MUTED,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD,
  SETTINGS_V2_LIST,
  SETTINGS_V2_STACK,
  SETTINGS_V2_FORM_STACK_COMFORTABLE,
} from "@/app/components/settings/settingsV2Chrome"
import { SETTINGS_SUPPORT_DESTINATIONS } from "@/lib/settings/settingsSupportLegalDestinations"
import { useState } from "react"

type Props = {
  onOpenReview: () => void
}

export default function SettingsSupportWorkspace({ onOpenReview }: Props) {
  const [bugReportOpen, setBugReportOpen] = useState(false)

  return (
    <div
      className={`${SETTINGS_V2_STACK} ${SETTINGS_V2_FORM_STACK_COMFORTABLE}`}
      data-testid="settings.support"
    >
      <section className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD}`}>
        <p className={`${SETTINGS_V2_BODY_MUTED} mb-4`}>
          Get help, send feedback, or report an issue. Do not include broker credentials or payment
          details in bug reports.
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