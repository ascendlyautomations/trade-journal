"use client"

import type { RefObject } from "react"
import { useCallback, useEffect, useState } from "react"
import { Check, Copy, Eye, EyeOff, Loader2 } from "lucide-react"
import { useTradeRoomBroadcast } from "./useTradeRoomBroadcast.ts"
import {
  copyObsFieldToClipboard,
  setObsStreamKeyRevealed,
} from "@/lib/livekit/client/tradeRoomBroadcastStore.ts"
import TradeRoomBroadcastHostStreamTitleEditor from "./TradeRoomBroadcastHostStreamTitleEditor.tsx"
import TradeRoomObsPhaseStatus from "./TradeRoomObsPhaseStatus.tsx"

export type TradeRoomObsPrivateSetupContentProps = {
  videoRef: (el: HTMLVideoElement | null) => void
  containerRef?: RefObject<HTMLDivElement | null>
  onRetryCredentials: () => void
  onRegenerateCredentials: () => void
  obsPreparingHost: boolean
  encoderConnected: boolean
  waitingForObsEncoder: boolean
  roomId?: string
  accessToken?: string | null
  hostSessionId?: string
}

type CopiedField = "rtmp" | "key" | null

export default function TradeRoomObsPrivateSetupContent({
  videoRef,
  containerRef,
  onRetryCredentials,
  onRegenerateCredentials,
  obsPreparingHost,
  encoderConnected,
  waitingForObsEncoder,
  roomId,
  accessToken,
  hostSessionId,
}: TradeRoomObsPrivateSetupContentProps) {
  const broadcast = useTradeRoomBroadcast()
  const [copiedField, setCopiedField] = useState<CopiedField>(null)
  const [confirmRegenerate, setConfirmRegenerate] = useState(false)

  const flashCopied = useCallback((field: Exclude<CopiedField, null>) => {
    setCopiedField(field)
  }, [])

  useEffect(() => {
    if (!copiedField) return
    const t = window.setTimeout(() => setCopiedField(null), 2000)
    return () => window.clearTimeout(t)
  }, [copiedField])

  const connectionStatus = encoderConnected
    ? "OBS connected — private preview below. You are not live to the room yet."
    : waitingForObsEncoder
      ? "Waiting for OBS — in OBS use Start Streaming with the credentials below."
      : broadcast.obsBroadcastBootstrapping
        ? "Connecting to TradeTraxs…"
        : broadcast.obsStudio?.credentialsBusy
          ? "Generating stream credentials…"
          : "Waiting for OBS encoder…"

  const copyRtmp = () => {
    const url = broadcast.obsStudio?.rtmpUrl
    if (!url) return
    void copyObsFieldToClipboard(url).then(() => flashCopied("rtmp"))
  }

  const copyKey = () => {
    const key = broadcast.obsStudio?.revealedStreamKey
    if (!key) return
    void copyObsFieldToClipboard(key).then(() => flashCopied("key"))
  }

  return (
    <div className="flex min-h-0 flex-col gap-3">
      {roomId && accessToken && hostSessionId && broadcast.isPublishing ? (
        <TradeRoomBroadcastHostStreamTitleEditor
          roomId={roomId}
          accessToken={accessToken}
          sessionId={hostSessionId}
          compact
        />
      ) : null}

      <section className="tt-broadcast-obs-setup-card space-y-3 p-4 text-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <MotionSafeHeader />
        </div>

        <TradeRoomObsPhaseStatus />

        <p className="text-xs leading-relaxed text-[color:var(--tt-text-secondary)]">
          Viewers cannot see this room until you tap{" "}
          <span className="font-semibold text-[color:var(--tt-text)]">
            Go live to room
          </span>
          . Use{" "}
          <span className="font-semibold text-[color:var(--tt-text)]">
            Cancel setup
          </span>{" "}
          on the room bar to revoke ingress and end this session.
        </p>

        {broadcast.obsStudio?.credentialsError ? (
          <div
            className={`tt-broadcast-obs-credentials-error space-y-2 rounded-lg border p-3 text-xs ${
              broadcast.obsStudio.credentialsLostOrUnavailable
                ? "tt-broadcast-obs-credentials-error--warn"
                : "tt-broadcast-obs-credentials-error--fail"
            }`}
          >
            <p>{broadcast.obsStudio.credentialsError}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={broadcast.isBusy || broadcast.obsStudio.credentialsBusy}
                onClick={() => void onRetryCredentials()}
                className="tt-v2-btn-secondary px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                {broadcast.obsStudio.credentialsLostOrUnavailable ? "Try again" : "Retry"}
              </button>
              <button
                type="button"
                disabled={broadcast.isBusy || broadcast.obsStudio.credentialsBusy}
                onClick={() => setConfirmRegenerate(true)}
                className="tt-v2-btn-secondary px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                Regenerate stream key
              </button>
            </div>
          </div>
        ) : null}

        {broadcast.obsStudio?.rtmpUrl ? (
          <MotionSafeObsInstructions />
        ) : !broadcast.obsStudio?.credentialsBusy &&
          !broadcast.obsBroadcastBootstrapping &&
          !broadcast.obsStudio?.credentialsError ? (
          <p className="flex items-center gap-2 text-xs text-[color:var(--tt-text-muted)]">
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden />
            Waiting for streaming credentials…
          </p>
        ) : null}

        {broadcast.obsStudio?.rtmpUrl ? (
          <div className="space-y-3 text-xs">
            <div className="space-y-1.5">
              <div className="tt-broadcast-obs-field-label">Server (RTMP URL)</div>
              <div className="flex flex-wrap items-center gap-2">
                <code className="tt-broadcast-obs-credential-value max-w-full min-w-0 flex-1">
                  {broadcast.obsStudio.rtmpUrl}
                </code>
                <button
                  type="button"
                  className="tt-broadcast-obs-copy-btn"
                  onClick={copyRtmp}
                >
                  {copiedField === "rtmp" ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="tt-broadcast-obs-field-label">Stream key</div>
                <button
                  type="button"
                  className="tt-broadcast-obs-reveal-btn"
                  onClick={() =>
                    setObsStreamKeyRevealed(!broadcast.obsStudio?.revealedStreamKey)
                  }
                >
                  {broadcast.obsStudio?.revealedStreamKey ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden /> Hide
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden /> Reveal
                    </>
                  )}
                </button>
              </div>
              {broadcast.obsStudio.revealedStreamKey ? (
                <div className="flex flex-wrap items-center gap-2">
                  <code className="tt-broadcast-obs-credential-value tt-broadcast-obs-credential-value--key max-w-full min-w-0 flex-1">
                    {broadcast.obsStudio.revealedStreamKey}
                  </code>
                  <button
                    type="button"
                    className="tt-broadcast-obs-copy-btn"
                    onClick={copyKey}
                  >
                    {copiedField === "key" ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <p className="text-[color:var(--tt-text-muted)]">
                  Hidden by default. Reveal only on a trusted device. Do not share
                  outside OBS.
                </p>
              )}
              {!broadcast.obsStudio?.credentialsError ? (
                <button
                  type="button"
                  disabled={broadcast.isBusy || broadcast.obsStudio?.credentialsBusy}
                  onClick={() => setConfirmRegenerate(true)}
                  className="tt-v2-btn-ghost text-xs font-medium disabled:opacity-50"
                >
                  Regenerate stream key
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>

      <p
        className={`text-xs ${
          encoderConnected
            ? "font-medium text-[color:var(--tt-positive)]"
            : "text-[color:var(--tt-accent)]"
        }`}
        role="status"
      >
        {connectionStatus}
      </p>

      <div
        ref={containerRef}
        className="tt-broadcast-obs-preview relative aspect-video w-full overflow-hidden rounded-lg"
      >
        {broadcast.isPublishing && broadcast.broadcasterPreviewError ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/80 px-4 text-center text-sm text-amber-200">
            {broadcast.broadcasterPreviewError}
          </div>
        ) : null}
        {!encoderConnected && obsPreparingHost ? (
          <div className="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center bg-black/70 px-4 text-center text-sm text-gray-200">
            No preview yet — connect OBS to see your program feed here (private).
          </div>
        ) : null}
        <video
          ref={videoRef}
          data-tt-broadcast-media="true"
          className="h-full w-full object-contain"
          playsInline
          muted
          autoPlay
        />
      </div>

      {confirmRegenerate ? (
        <div className="tt-broadcast-obs-confirm space-y-3 rounded-lg border p-4 text-sm">
          <h3 className="font-semibold text-[color:var(--tt-text)]">
            Regenerate stream key?
          </h3>
          <p className="text-xs text-[color:var(--tt-text-secondary)]">
            The current key stops working in OBS immediately. Paste the new key in
            OBS Settings → Stream, then click Start Streaming again. The room does not go
            live until you tap Go live to room after preview returns.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className="tt-v2-btn-secondary px-3 py-2 text-xs"
              onClick={() => setConfirmRegenerate(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={broadcast.isBusy || broadcast.obsStudio?.credentialsBusy}
              className="tt-v2-btn-destructive px-3 py-2 text-xs disabled:opacity-50"
              onClick={() => {
                setConfirmRegenerate(false)
                void onRegenerateCredentials()
              }}
            >
              Regenerate
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function MotionSafeHeader() {
  return (
    <>
      <h2 className="text-base font-semibold text-[color:var(--tt-text)]">
        Broadcast setup — OBS Studio
      </h2>
    </>
  )
}

function MotionSafeObsInstructions() {
  return (
    <ol className="list-decimal space-y-1 pl-4 text-xs text-[color:var(--tt-text-secondary)]">
      <li>
        In OBS: <span className="text-[color:var(--tt-text)]">Settings → Stream</span>
      </li>
      <li>
        Service: <span className="text-[color:var(--tt-text)]">Custom…</span>
      </li>
      <li>Paste the server URL and stream key below</li>
      <li>
        Click <span className="text-[color:var(--tt-text)]">Start Streaming</span> in
        OBS (not Go Live here)
      </li>
    </ol>
  )
}