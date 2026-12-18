"use client"

import type { ReactNode } from "react"
import {
  SETTINGS_V2_LIST_ROW_SUB,
  SETTINGS_V2_LIST_ROW_TITLE,
  SETTINGS_V2_SETTING_ROW,
  SETTINGS_V2_SETTING_ROW_ACTION,
  SETTINGS_V2_SETTING_ROW_MAIN,
} from "@/app/components/settings/settingsV2Chrome"

type Props = {
  title: string
  description?: string
  children: ReactNode
}

export default function SettingsV2SettingRow({
  title,
  description,
  children,
}: Props) {
  return (
    <div className={SETTINGS_V2_SETTING_ROW}>
      <div className={SETTINGS_V2_SETTING_ROW_MAIN}>
        <p className={SETTINGS_V2_LIST_ROW_TITLE}>{title}</p>
        {description ? (
          <p className={SETTINGS_V2_LIST_ROW_SUB}>{description}</p>
        ) : null}
      </div>
      <div className={SETTINGS_V2_SETTING_ROW_ACTION}>{children}</div>
    </div>
  )
}