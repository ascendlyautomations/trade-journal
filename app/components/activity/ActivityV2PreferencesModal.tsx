"use client"

import Modal from "@/app/components/ui/Modal"
import NotificationPreferencesSettingsSection from "@/app/components/NotificationPreferencesSettingsSection"

export type ActivityV2PreferencesModalProps = {
  open: boolean
  userId: string | null
  onClose: () => void
}

export default function ActivityV2PreferencesModal({
  open,
  userId,
  onClose,
}: ActivityV2PreferencesModalProps) {
  if (!userId) return null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Notification preferences"
      panelClassName="max-h-[min(90vh,42rem)] w-full max-w-lg overflow-y-auto"
    >
      <NotificationPreferencesSettingsSection userId={userId} layout="settings" />
    </Modal>
  )
}