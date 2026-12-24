"use client"

import Modal from "@/app/components/ui/Modal"
import {
  FEEDBACK_DESTRUCTIVE_BUTTON_CLASS,
  FEEDBACK_SECONDARY_BUTTON_CLASS,
} from "@/app/components/ui/feedbackChrome"

export type ActivityV2ClearAllModalProps = {
  open: boolean
  onClose: () => void
  clearing: boolean
  onConfirm: () => void
}

export default function ActivityV2ClearAllModal({
  open,
  onClose,
  clearing,
  onConfirm,
}: ActivityV2ClearAllModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Clear all notifications"
      size="sm"
      closeDisabled={clearing}
      panelClassName="tt-activity-v2-modal-panel border border-[var(--tt-border)] bg-[var(--tt-surface)] text-[var(--tt-text)] shadow-lg"
      bodyClassName="text-[var(--tt-text-secondary)]"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            disabled={clearing}
            onClick={onClose}
            className={`${FEEDBACK_SECONDARY_BUTTON_CLASS} h-[var(--tt-control-height)] min-w-[5.5rem] px-4 text-sm font-medium disabled:opacity-50`}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={clearing}
            onClick={onConfirm}
            className={`${FEEDBACK_DESTRUCTIVE_BUTTON_CLASS} h-[var(--tt-control-height)] min-w-[5.5rem] px-4 text-sm font-semibold disabled:opacity-50`}
          >
            {clearing ? "Clearing…" : "Clear all"}
          </button>
        </div>
      }
    >
      <p className="text-sm text-[var(--tt-text)]">
        This removes all notifications from your Activity inbox. It does not mark
        them read — they are deleted permanently for your account.
      </p>
    </Modal>
  )
}