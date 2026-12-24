"use client"

import "@/app/components/settings/settingsV2Canvas.css"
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
      panelClassName="tt-activity-v2-prefs-modal w-full max-w-[35rem] max-h-[min(90dvh,40rem)]"
      bodyClassName="px-4 py-3 sm:px-5 sm:py-3.5"
    >
      <div data-tt-settings-v2 className="min-w-0">
        <NotificationPreferencesSettingsSection userId={userId} layout="modal" />
      </div>
    </Modal>
  )
}