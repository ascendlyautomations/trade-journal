"use client"

import Modal from "@/app/components/ui/Modal"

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
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={clearing}
            onClick={onClose}
            className="tt-activity-v2-modal-btn-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={clearing}
            onClick={onConfirm}
            className="tt-activity-v2-modal-btn-primary bg-[var(--tt-danger)] text-white hover:opacity-90"
          >
            {clearing ? "Clearing…" : "Clear"}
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