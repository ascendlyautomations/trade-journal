"use client"

import NotificationPreferencesSettingsSection from "@/app/components/NotificationPreferencesSettingsSection"

type ActivityV2PreferencesPanelProps = {
  userId: string
}

export default function ActivityV2PreferencesPanel({
  userId,
}: ActivityV2PreferencesPanelProps) {
  return (
    <NotificationPreferencesSettingsSection userId={userId} layout="sidebar" />
  )
}