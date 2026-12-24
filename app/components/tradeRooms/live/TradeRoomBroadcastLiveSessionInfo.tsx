"use client"

import { CircleHelp } from "lucide-react"

type Props = {
  videoSource: "obs" | "screen" | "camera" | undefined
  obsPreparing: boolean
  className?: string
}

function liveSessionInfoText(
  videoSource: Props["videoSource"],
  obsPreparing: boolean
): string {
  if (videoSource === "obs") {
    if (obsPreparing) {
      return "Private OBS setup: configure RTMP below, then Go live to room when the preview is ready. Cancel setup ends this session."
    }
    return "Program video and audio come from OBS. This browser session is for preview, moderation, and chat. Use End broadcast in TradeTraxs to stop the stream and revoke credentials."
  }
  return "Stream audio uses this broadcast session, not General Voice. Screen sharing and camera controls are in Manage stream."
}

export default function TradeRoomBroadcastLiveSessionInfo({
  videoSource,
  obsPreparing,
  className = "",
}: Props) {
  const text = liveSessionInfoText(videoSource, obsPreparing)
  return (
    <button
      type="button"
      className={`tt-v2-btn-ghost tt-broadcast-live-info-btn shrink-0 p-1.5 ${className}`}
      title={text}
      aria-label="About this live session"
    >
      <CircleHelp size={16} className="text-[color:var(--tt-text-muted)]" />
    </button>
  )
}