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
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import {
  Monitor,
  Radio,
  Users,
  Video,
  Megaphone,
  type LucideIcon,
} from "lucide-react"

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

const VIDEO_SOURCES: {
  id: TradeRoomBroadcastVideoSource
  label: string
  icon: LucideIcon
}[] = [
  { id: "screen", label: "Screen", icon: Monitor },
  { id: "camera", label: "Camera", icon: Video },
  { id: "obs", label: "OBS Studio", icon: Radio },
]

const VIDEO_HINTS: Record<TradeRoomBroadcastVideoSource, string> = {
  screen:
    "Allow browser screen sharing and macOS Screen Recording if prompted.",
  camera: "Grant camera and microphone permission before starting.",
  obs: "Program video and audio from OBS via RTMP. This browser session stays connected for moderation, chat, and Invite to Talk. You are not live until Go live to room.",
}

const VOICE_MODES: {
  id: TradeRoomBroadcastVoiceMode
  title: string
  description: string
  icon: LucideIcon
}[] = [
  {
    id: "broadcast_only",
    title: "Broadcast only",
    description: "Viewers watch and chat",
    icon: Megaphone,
  },
  {
    id: "open_voice",
    title: "Open voice",
    description: "Viewers can join conversation",
    icon: Users,
  },
]

function GoLiveDialogHeader({ onClose, disabled }: { onClose: () => void; disabled: boolean }) {
  return (
    <header className="tt-broadcast-go-live-header relative flex shrink-0 items-start gap-3 px-5 pb-4 pt-5">
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-accent)]"
        aria-hidden
      >
        <Radio className="h-5 w-5" strokeWidth={1.75} />
      </div>
      <div className="min-w-0 flex-1 pr-8">
        <h2 id="go-live-title" className="text-lg font-semibold text-[color:var(--tt-text)]">
          Go Live
        </h2>
        <p className="mt-0.5 text-sm text-[color:var(--tt-text-secondary)]">
          Set up your livestream
        </p>
        <p className="tt-broadcast-go-live-hint mt-2">
          Dedicated live video — separate from General Voice in this room.
        </p>
      </div>
      <ModalCloseButton
        onClick={onClose}
        disabled={disabled}
        className="absolute right-3 top-3"
      />
    </header>
  )
}

function GoLiveDialogFooter({
  busy,
  canSubmit,
  primaryCta,
  onClose,
  onConfirm,
}: {
  busy: boolean
  canSubmit: boolean
  primaryCta: string
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <footer className="tt-broadcast-go-live-footer flex shrink-0 justify-end gap-2 px-5 py-4">
      <button
        type="button"
        disabled={busy}
        onClick={onClose}
        className="tt-v2-btn-secondary px-4 py-2 text-sm disabled:opacity-50"
      >
        Cancel
      </button>
      <button
        type="button"
        disabled={busy || !canSubmit}
        onClick={onConfirm}
        className="tt-v2-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold disabled:opacity-50"
      >
        <Radio className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
        {primaryCta}
      </button>
    </footer>
  )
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
    busy ? "Starting…" : videoSource === "obs" ? "Set up OBS" : "Go Live"

  const titleLen = streamTitle.trim().length
  const canSubmit =
    titleLen > 0 && titleLen <= TRADE_ROOM_BROADCAST_STREAM_TITLE_MAX

  const handleConfirm = () => {
    onConfirm({
      videoSource,
      voiceMode,
      enableBroadcasterMic: enableMic,
      streamTitle: streamTitle.trim(),
    })
  }

  const scrollBody = (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pb-5">
      {phoneWeb ? (
        <div {...dismiss}>
          <div className="flex justify-center pt-1 pb-1 md:hidden">
            <div
              className="h-1 w-10 rounded-full bg-[color:var(--tt-border)]"
              aria-hidden
            />
          </div>
        </div>
      ) : null}

      <TradeRoomBroadcastStreamTitleField
        value={streamTitle}
        onChange={setStreamTitle}
        disabled={busy}
      />

      <div>
        <p id="go-live-video-label" className="tt-broadcast-go-live-section-label">
          Video source
        </p>
        <div
          className="tt-broadcast-go-live-source-grid"
          role="radiogroup"
          aria-labelledby="go-live-video-label"
        >
          {VIDEO_SOURCES.map((source) => {
            const Icon = source.icon
            const selected = videoSource === source.id
            return (
              <button
                key={source.id}
                type="button"
                role="radio"
                aria-checked={selected}
                data-selected={selected ? "true" : "false"}
                className="tt-broadcast-go-live-source-card"
                onClick={() => setVideoSource(source.id)}
              >
                <span className="tt-broadcast-go-live-source-card-icon">
                  <Icon className="h-[1.125rem] w-[1.125rem]" strokeWidth={1.75} />
                </span>
                <span>{source.label}</span>
              </button>
            )
          })}
        </div>
        <p className="tt-broadcast-go-live-hint mt-2">{VIDEO_HINTS[videoSource]}</p>
      </div>

      <div>
        <p id="go-live-voice-label" className="tt-broadcast-go-live-section-label">
          Voice mode
        </p>
        <div
          className="flex flex-col gap-2"
          role="radiogroup"
          aria-labelledby="go-live-voice-label"
        >
          {VOICE_MODES.map((mode) => {
            const Icon = mode.icon
            const selected = voiceMode === mode.id
            return (
              <button
                key={mode.id}
                type="button"
                role="radio"
                aria-checked={selected}
                data-selected={selected ? "true" : "false"}
                className="tt-broadcast-go-live-voice-row"
                onClick={() => setVoiceMode(mode.id)}
              >
                <span className="tt-broadcast-go-live-voice-icon">
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-[color:var(--tt-text)]">
                    {mode.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-[color:var(--tt-text-muted)]">
                    {mode.description}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <label className="tt-broadcast-go-live-mic-row">
        <input
          type="checkbox"
          checked={enableMic}
          disabled={busy}
          onChange={(e) => setEnableMic(e.target.checked)}
        />
        Include my microphone (moderation)
      </label>
    </div>
  )

  const dialogInner = (
    <div className="flex min-h-0 flex-1 flex-col">
      <GoLiveDialogHeader onClose={onClose} disabled={busy} />
      {scrollBody}
      <GoLiveDialogFooter
        busy={busy}
        canSubmit={canSubmit}
        primaryCta={primaryCta}
        onClose={onClose}
        onConfirm={handleConfirm}
      />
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
          className="tt-broadcast-go-live-dialog relative flex max-h-[min(92svh,640px)] w-full max-w-[34rem] flex-col overflow-hidden rounded-t-2xl shadow-2xl md:rounded-xl"
          onClick={(e) => e.stopPropagation()}
        >
          {dialogInner}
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
      ariaLabel="Go Live"
      panelClassName="tt-broadcast-go-live-dialog relative max-w-[34rem]"
    >
      {dialogInner}
    </TradeRoomV2ModalShell>
  )
}