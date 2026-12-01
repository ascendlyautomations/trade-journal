"use client"

import { createPortal } from "react-dom"
import { useEffect, useState } from "react"
import { usePhoneWebTouchTarget } from "@/lib/usePhoneWebTouchTarget"
import { useMobileWebSheetDismiss } from "@/lib/useMobileWebSheetDismiss"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"
import type {
  TradeRoomBroadcastVideoSource,
  TradeRoomBroadcastVoiceMode,
} from "@/lib/livekit/tradeRoomBroadcastVoiceMode.ts"
import { TRADE_ROOM_BROADCAST_STREAM_TITLE_MAX } from "@/lib/livekit/tradeRoomBroadcastStreamTitle.ts"
import TradeRoomBroadcastStreamTitleField from "./TradeRoomBroadcastStreamTitleField.tsx"
import TradeRoomV2ModalShell from "@/app/components/tradeRooms/TradeRoomV2ModalShell"

export type GoLiveDialogResult = {
  videoSource: TradeRoomBroadcastVideoSource
  voiceMode: TradeRoomBroadcastVoiceMode
  enableBroadcasterMic: boolean
  streamTitle: string
}

type Props = {
  open: boolean
  onClose: () => void
  onConfirm: (result: GoLiveDialogResult) => void
  busy: boolean
}

export default function TradeRoomBroadcastGoLiveDialog({
  open,
  onClose,
  onConfirm,
  busy,
}: Props) {
  const [videoSource, setVideoSource] =
    useState<TradeRoomBroadcastVideoSource>("screen")
  const [voiceMode, setVoiceMode] =
    useState<TradeRoomBroadcastVoiceMode>("broadcast_only")
  const [enableMic, setEnableMic] = useState(true)
  const [streamTitle, setStreamTitle] = useState("")
  const phoneWeb = usePhoneWebTouchTarget()
  const [mounted, setMounted] = useState(false)
  const dismiss = useMobileWebSheetDismiss(onClose)

  useEffect(() => setMounted(true), [])
  useModalScrollLock(open)

  if (!open || !mounted) return null

  const primaryCta =
    busy ? "Starting…" : videoSource === "obs" ? "Set up OBS" : "Start stream"

  const body = (
    <div className="flex min-h-0 flex-1 flex-col gap-0 overflow-y-auto p-4">
      {phoneWeb ? (
        <div {...dismiss}>
          <div className="flex justify-center pt-1 pb-2 md:hidden">
            <div
              className="h-1 w-10 rounded-full bg-[color:var(--tt-border)]"
              aria-hidden
            />
          </div>
        </div>
      ) : null}
      <h2 id="go-live-title" className="text-lg font-semibold text-[color:var(--tt-text)]">
        Go live
      </h2>
      <p className="mt-1 text-sm text-[color:var(--tt-text-secondary)]">
        Stream video in a dedicated live session — separate from General Voice.
        {videoSource === "obs"
          ? " OBS setup shows RTMP credentials; you are not live until Go live to room."
          : null}
      </p>

      <div className="mt-4">
        <TradeRoomBroadcastStreamTitleField
          value={streamTitle}
          onChange={setStreamTitle}
          disabled={busy}
        />
      </div>

      <fieldset className="mt-4 space-y-2">
        <legend className="tt-broadcast-obs-field-label normal-case tracking-normal">
          Video source
        </legend>
        <label
          className={`tt-broadcast-go-live-option flex cursor-pointer gap-2 px-3 py-2 ${
            videoSource === "screen" ? "items-start" : "items-center"
          }`}
        >
          <input
            type="radio"
            name="videoSource"
            checked={videoSource === "screen"}
            onChange={() => setVideoSource("screen")}
            className={videoSource === "screen" ? "mt-1 shrink-0" : "shrink-0"}
          />
          <span className="text-sm text-[color:var(--tt-text)]">
            <span className="font-medium">Screen / window / tab</span>
            {videoSource === "screen" ? (
              <span className="mt-0.5 block text-xs text-[color:var(--tt-text-muted)]">
                Allow browser screen sharing and macOS Screen Recording if prompted.
              </span>
            ) : null}
          </span>
        </label>
        <label
          className={`tt-broadcast-go-live-option flex cursor-pointer gap-2 px-3 py-2 ${
            videoSource === "camera" ? "items-start" : "items-center"
          }`}
        >
          <input
            type="radio"
            name="videoSource"
            checked={videoSource === "camera"}
            onChange={() => setVideoSource("camera")}
            className={videoSource === "camera" ? "mt-1 shrink-0" : "shrink-0"}
          />
          <span className="text-sm text-[color:var(--tt-text)]">
            <span className="font-medium">Camera / webcam</span>
            {videoSource === "camera" ? (
              <span className="mt-0.5 block text-xs text-[color:var(--tt-text-muted)]">
                Grant camera and microphone permission before starting.
              </span>
            ) : null}
          </span>
        </label>
        <label
          className={`tt-broadcast-go-live-option flex cursor-pointer gap-2 px-3 py-2 ${
            videoSource === "obs" ? "items-start" : "items-center"
          }`}
        >
          <input
            type="radio"
            name="videoSource"
            checked={videoSource === "obs"}
            onChange={() => setVideoSource("obs")}
            className={videoSource === "obs" ? "mt-1 shrink-0" : "shrink-0"}
          />
          <span className="text-sm text-[color:var(--tt-text)]">
            <span className="font-medium">OBS Studio</span>
            {videoSource === "obs" ? (
              <span className="mt-0.5 block text-xs text-[color:var(--tt-text-muted)]">
                Program video and audio from OBS via RTMP. This browser session stays
                connected for moderation, chat, and Invite to Talk.
              </span>
            ) : null}
          </span>
        </label>
      </fieldset>

      <fieldset className="mt-4 space-y-2">
        <legend className="tt-broadcast-obs-field-label normal-case tracking-normal">
          Voice
        </legend>
        <label
          className={`tt-broadcast-go-live-option flex cursor-pointer gap-2 px-3 py-2 ${
            voiceMode === "broadcast_only" ? "items-start" : "items-center"
          }`}
        >
          <input
            type="radio"
            name="voiceMode"
            checked={voiceMode === "broadcast_only"}
            onChange={() => setVoiceMode("broadcast_only")}
            className={
              voiceMode === "broadcast_only" ? "mt-1 shrink-0" : "shrink-0"
            }
          />
          <span className="text-sm text-[color:var(--tt-text)]">
            <span className="font-medium">Broadcast only</span>
            {voiceMode === "broadcast_only" ? (
              <span className="mt-0.5 block text-xs text-[color:var(--tt-text-muted)]">
                Viewers watch and chat
              </span>
            ) : null}
          </span>
        </label>
        <label
          className={`tt-broadcast-go-live-option flex cursor-pointer gap-2 px-3 py-2 ${
            voiceMode === "open_voice" ? "items-start" : "items-center"
          }`}
        >
          <input
            type="radio"
            name="voiceMode"
            checked={voiceMode === "open_voice"}
            onChange={() => setVoiceMode("open_voice")}
            className={voiceMode === "open_voice" ? "mt-1 shrink-0" : "shrink-0"}
          />
          <span className="text-sm text-[color:var(--tt-text)]">
            <span className="font-medium">Open voice</span>
            {voiceMode === "open_voice" ? (
              <span className="mt-0.5 block text-xs text-[color:var(--tt-text-muted)]">
                Viewers can join conversation
              </span>
            ) : null}
          </span>
        </label>
      </fieldset>

      <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-[color:var(--tt-text)]">
        <input
          type="checkbox"
          checked={enableMic}
          disabled={busy}
          onChange={(e) => setEnableMic(e.target.checked)}
        />
        Include my microphone (moderation)
      </label>

      <div className="mt-6 flex justify-end gap-2 border-t border-[color:var(--tt-border)] pt-4">
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          className="tt-v2-btn-secondary px-3 py-2 text-sm disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={
            busy ||
            streamTitle.trim().length === 0 ||
            streamTitle.trim().length > TRADE_ROOM_BROADCAST_STREAM_TITLE_MAX
          }
          onClick={() =>
            onConfirm({
              videoSource,
              voiceMode,
              enableBroadcasterMic: enableMic,
              streamTitle: streamTitle.trim(),
            })
          }
          className="tt-v2-btn-primary px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          {primaryCta}
        </button>
      </div>
    </div>
  )

  if (phoneWeb) {
    return createPortal(
      <div
        className="tt-trade-rooms-v2-modal-backdrop fixed inset-0 z-[10050] flex items-end justify-center md:items-center md:p-4"
        role="presentation"
        onClick={busy ? undefined : onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="go-live-title"
          className="tt-broadcast-go-live-dialog w-full max-w-md overflow-hidden rounded-t-2xl shadow-2xl md:rounded-xl"
          onClick={(e) => e.stopPropagation()}
        >
          {body}
        </div>
      </div>,
      document.body
    )
  }

  return (
    <TradeRoomV2ModalShell
      open={open}
      onClose={onClose}
      closeDisabled={busy}
      ariaLabel="Go live"
      panelClassName="tt-broadcast-go-live-dialog max-w-md"
    >
      {body}
    </TradeRoomV2ModalShell>
  )
}