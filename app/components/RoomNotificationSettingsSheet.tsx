"use client"

import { useEffect } from "react"
import { createPortal } from "react-dom"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"
import {
  OVERLAY_BACKDROP_SCRIM_CLASS,
  OVERLAY_SHEET_BACKDROP_CLASS,
  OVERLAY_SHEET_HEADER_BORDER,
  OVERLAY_SHEET_PANEL_CLASS,
  OVERLAY_SHEET_TITLE_CLASS,
} from "@/lib/webAppearance/overlayPresentation"

type SectionRow = { id: string; name?: string | null }

type RoomNotificationSettingsSheetProps = {
  open: boolean
  onClose: () => void
  roomName?: string | null
  sections: SectionRow[]
  roomNotificationsEnabled: boolean
  channelPrefs: Record<string, boolean>
  savingSectionId: string | null
  savingRoomLevel: boolean
  onToggleRoomLevel: (enabled: boolean) => void
  onToggleChannel: (sectionId: string, enabled: boolean) => void
}

export default function RoomNotificationSettingsSheet({
  open,
  onClose,
  roomName,
  sections,
  roomNotificationsEnabled,
  channelPrefs,
  savingSectionId,
  savingRoomLevel,
  onToggleRoomLevel,
  onToggleChannel,
}: RoomNotificationSettingsSheetProps) {
  useModalScrollLock(open)

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open || typeof document === "undefined") return null

  const label = roomName?.trim() || "Trade Room"

  return createPortal(
    <div
      className={`${OVERLAY_SHEET_BACKDROP_CLASS} md:items-center md:p-4 md:pt-[max(1rem,var(--safe-area-top))] md:pb-[max(1rem,var(--safe-area-bottom))]`}
      role="presentation"
      onClick={onClose}
    >
      <div className={OVERLAY_BACKDROP_SCRIM_CLASS} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-notification-settings-title"
        className={`${OVERLAY_SHEET_PANEL_CLASS} relative z-10 flex max-h-[min(85svh,560px)] w-full max-w-md md:rounded-[var(--tt-radius-xl)] md:pb-0`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={OVERLAY_SHEET_HEADER_BORDER}>
          <div className="min-w-0">
            <h2 id="room-notification-settings-title" className={`truncate ${OVERLAY_SHEET_TITLE_CLASS}`}>
              Notification Settings
            </h2>
            <p className="truncate text-xs text-[color:var(--tt-text-secondary)]">{label}</p>
          </div>
          <ModalCloseButton onClick={onClose} />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <label className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/5 px-3 py-3">
            <div>
              <p className="text-sm font-medium text-white">Room notifications</p>
              <p className="text-xs text-gray-400">
                Master switch for all channels in this room
              </p>
            </div>
            <input
              type="checkbox"
              checked={roomNotificationsEnabled}
              disabled={savingRoomLevel}
              onChange={(e) => onToggleRoomLevel(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-green-500"
              aria-label="Enable room notifications"
            />
          </label>

          {sections.length > 0 ? (
            <div className="mt-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                Channels
              </p>
              {sections.map((section) => {
                const enabled = channelPrefs[section.id] !== false
                const saving = savingSectionId === section.id
                return (
                  <label
                    key={section.id}
                    className={`flex items-center justify-between gap-3 rounded-lg border border-white/10 px-3 py-2.5 ${
                      roomNotificationsEnabled
                        ? "bg-white/5"
                        : "bg-black/20 opacity-60"
                    }`}
                  >
                    <span className="truncate text-sm text-gray-200">
                      {section.name ?? "Channel"}
                    </span>
                    <input
                      type="checkbox"
                      checked={enabled && roomNotificationsEnabled}
                      disabled={!roomNotificationsEnabled || saving}
                      onChange={(e) =>
                        onToggleChannel(section.id, e.target.checked)
                      }
                      className="h-4 w-4 shrink-0 accent-green-500"
                      aria-label={`Notifications for ${section.name ?? "channel"}`}
                    />
                  </label>
                )
              })}
            </div>
          ) : (
            <p className="mt-4 text-sm text-gray-400">
              This room has no channels. Room-level notifications apply to all
              messages.
            </p>
          )}
        </div>

        <div className="shrink-0 border-t border-white/10 px-4 py-3">
          <p className="text-center text-xs text-gray-400">
            Changes save instantly
          </p>
        </div>
      </div>
    </div>,
    document.body
  )
}
