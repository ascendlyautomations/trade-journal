"use client"

import Modal from "@/app/components/ui/Modal"
import { formatTradeRoomJoinRequestMessage, senderDisplayName, type SenderProfile } from "@/lib/notificationsDisplay"

export type ActivityV2JoinRequestModalProps = {
  open: boolean
  onClose: () => void
  loading: boolean
  hasRequest: boolean
  status: "pending" | "approved" | "rejected"
  sender?: SenderProfile
  roomName?: string | null
  joinError: string | null
  joinAction: "approve" | "decline" | null
  onApprove: () => void
  onDecline: () => void
}

export default function ActivityV2JoinRequestModal({
  open,
  onClose,
  loading,
  hasRequest,
  status,
  sender,
  roomName,
  joinError,
  joinAction,
  onApprove,
  onDecline,
}: ActivityV2JoinRequestModalProps) {
  const pending = status === "pending" && hasRequest

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Trade room request"
      size="sm"
      closeDisabled={Boolean(joinAction)}
      panelClassName="tt-activity-v2-modal-panel border border-[var(--tt-border)] bg-[var(--tt-surface)] text-[var(--tt-text)] shadow-lg"
      bodyClassName="text-[var(--tt-text-secondary)]"
      footer={
        pending ? (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={Boolean(joinAction)}
              onClick={onDecline}
              className="tt-activity-v2-modal-btn-secondary"
            >
              {joinAction === "decline" ? "Declining…" : "Decline"}
            </button>
            <button
              type="button"
              disabled={Boolean(joinAction)}
              onClick={onApprove}
              className="tt-activity-v2-modal-btn-primary"
            >
              {joinAction === "approve" ? "Approving…" : "Approve"}
            </button>
          </div>
        ) : (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="tt-activity-v2-modal-btn-secondary"
            >
              Close
            </button>
          </div>
        )
      }
    >
      {loading && !hasRequest ? (
        <p className="text-sm">Loading this request…</p>
      ) : hasRequest ? (
        <div className="space-y-2 text-sm">
          <p className="text-[var(--tt-text)]">
            {formatTradeRoomJoinRequestMessage(
              senderDisplayName(sender),
              roomName
            )}
          </p>
          <p>
            {status === "approved"
              ? "Approved"
              : status === "rejected"
                ? "Declined"
                : "Waiting for your decision"}
          </p>
          {joinError ? (
            <p className="text-[var(--tt-danger)]" role="alert">
              {joinError}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-sm">
          This join request is no longer in your notifications.
        </p>
      )}
    </Modal>
  )
}