"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { ConnectionState } from "livekit-client"
import { Hand, Minimize2, Radio } from "lucide-react"
import { useTradeRoomBroadcast } from "./useTradeRoomBroadcast.ts"
import {
  sendTradeRoomBroadcastChatMessage,
  setBroadcastInteractivePollDemand,
  setTradeRoomBroadcastStudioPresentation,
  stopTradeRoomBroadcast,
  syncTradeRoomBroadcastLocalPreviewElement,
  toggleTradeRoomBroadcastRaisedHand,
  retryTradeRoomBroadcasterCapture,
} from "@/lib/livekit/client/tradeRoomBroadcastStore.ts"
import { getBroadcastPublisherCredentials } from "@/lib/livekit/client/tradeRoomBroadcastPublisherLifecycle.ts"
import { tradeRoomBroadcastGlobalChromeVisible } from "@/lib/livekit/client/tradeRoomBroadcastGlobalChromeVisibility.ts"
import TradeRoomBroadcastHostSidebar from "./TradeRoomBroadcastHostSidebar.tsx"
import TradeRoomBroadcastStudioShell from "./TradeRoomBroadcastStudioShell.tsx"
import TradeRoomBroadcastViewerStudioChrome from "./TradeRoomBroadcastViewerStudioChrome.tsx"
import TradeRoomBroadcastHostToolbar from "./TradeRoomBroadcastHostToolbar.tsx"
import TradeRoomBroadcastHostMiniPlayer from "./TradeRoomBroadcastHostMiniPlayer.tsx"
import { useUserProfile } from "@/lib/UserProfileProvider"
import {
  getTradeRoomLiveModerationUiContextSnapshot,
  moderationUiCanActOnMember,
  subscribeTradeRoomLiveModerationUiContext,
} from "@/lib/livekit/client/tradeRoomLiveModerationUiContext.ts"
import { tradeRoomBroadcastMiniPanelPosition } from "@/lib/livekit/client/tradeRoomBroadcastMiniPlayerLayout.ts"
import { presentTradeRoomBroadcastStudio } from "@/lib/livekit/client/tradeRoomBroadcastStudioNavigation.ts"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import { useMaxMdViewport } from "@/lib/useMaxMdViewport"
import TradeRoomBroadcastDurationChrome from "./TradeRoomBroadcastDurationChrome.tsx"
import TradeRoomObsPhaseStatus from "./TradeRoomObsPhaseStatus.tsx"

type Props = {
  accessToken: string | null
  voiceSessionActive?: boolean
}

function connectionHeadline(state: ConnectionState): string {
  switch (state) {
    case ConnectionState.Connected:
      return "Connected"
    case ConnectionState.Connecting:
      return "Connecting…"
    case ConnectionState.Reconnecting:
    case ConnectionState.SignalReconnecting:
      return "Reconnecting…"
    case ConnectionState.Disconnected:
      return "Disconnected"
    default:
      return String(state)
  }
}

function connectionStatusClass(state: ConnectionState): string {
  if (state === ConnectionState.Connected) {
    return "tt-broadcast-connection--ok"
  }
  if (
    state === ConnectionState.Reconnecting ||
    state === ConnectionState.SignalReconnecting ||
    state === ConnectionState.Connecting
  ) {
    return "tt-broadcast-connection--warn"
  }
  if (state === ConnectionState.Disconnected) {
    return "tt-broadcast-connection--bad"
  }
  return "tt-broadcast-connection--ok"
}

export default function TradeRoomBroadcastGlobalChrome({
  accessToken,
  voiceSessionActive = false,
}: Props) {
  const { user, profile, loading: profileLoading } = useUserProfile()
  const maxMd = useMaxMdViewport()
  const nativeIos = useIsNativeIos()
  const mobilePersistentBar = maxMd && !nativeIos
  const broadcast = useTradeRoomBroadcast()
  const moderationCtx = useSyncExternalStore(
    subscribeTradeRoomLiveModerationUiContext,
    getTradeRoomLiveModerationUiContextSnapshot,
    getTradeRoomLiveModerationUiContextSnapshot
  )
  const chromeActive = useMemo(
    () => tradeRoomBroadcastGlobalChromeVisible(broadcast),
    [broadcast]
  )
  const isViewerStudioRole =
    broadcast.isWatching &&
    !broadcast.isPublishing &&
    (broadcast.role === "viewer" || broadcast.role === "conversation")
  const chatUserId = user?.id ?? broadcast.status.broadcasterUserId ?? null
  const chatDisplayName =
    profile?.name?.trim() ||
    profile?.username?.trim() ||
    broadcast.status.broadcasterDisplayName?.trim() ||
    "Broadcaster"
  const chatAvatarUrl = profile?.avatar_url ?? null
  const previewRef = useRef<HTMLVideoElement>(null)
  const [confirmEnd, setConfirmEnd] = useState(false)

  const bindPreview = useCallback(
    (el: HTMLVideoElement | null) => {
      ;(previewRef as React.MutableRefObject<HTMLVideoElement | null>).current = el
      if (el && chromeActive) syncTradeRoomBroadcastLocalPreviewElement(el)
    },
    [chromeActive]
  )

  useEffect(() => {
    if (chromeActive && previewRef.current) {
      syncTradeRoomBroadcastLocalPreviewElement(previewRef.current)
    }
  }, [chromeActive, broadcast.connectionState, broadcast.publisherCaptureDegraded])

  useEffect(() => {
    const sessionPollCovered =
      broadcast.isWatching || broadcast.isPublishing
    setBroadcastInteractivePollDemand(
      "global-studio",
      Boolean(accessToken && chromeActive && !sessionPollCovered),
      accessToken
    )
    return () => setBroadcastInteractivePollDemand("global-studio", false)
  }, [
    accessToken,
    chromeActive,
    broadcast.roomId,
    broadcast.isWatching,
    broadcast.isPublishing,
  ])

  const [elapsed, setElapsed] = useState("00:00")
  useEffect(() => {
    if (!chromeActive || !broadcast.status.startedAt) {
      return
    }
    const start = new Date(broadcast.status.startedAt).getTime()
    const tick = () => {
      const sec = Math.max(0, Math.floor((Date.now() - start) / 1000))
      const m = Math.floor(sec / 60)
      const s = sec % 60
      setElapsed(`${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`)
    }
    const first = window.setTimeout(tick, 0)
    const id = window.setInterval(tick, 1000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [chromeActive, broadcast.status.startedAt])

  const elapsedDisplay =
    !chromeActive || !broadcast.status.startedAt ? "00:00" : elapsed

  if (!chromeActive) {
    return null
  }

  if (isViewerStudioRole) {
    return (
      <TradeRoomBroadcastViewerStudioChrome
        accessToken={accessToken}
        viewerUserId={user?.id ?? null}
        viewerDisplayName={chatDisplayName}
        viewerAvatarUrl={chatAvatarUrl}
        canModerateStream={
          moderationCtx.canModerateRoom || moderationCtx.canManageRoom
        }
        canActOnTarget={(targetUserId) =>
          moderationUiCanActOnMember(moderationCtx, targetUserId)
        }
        voiceSessionActive={voiceSessionActive}
      />
    )
  }

  const miniPanelPosition = tradeRoomBroadcastMiniPanelPosition(voiceSessionActive)
  const streamTitle =
    broadcast.status.streamTitle?.trim() ||
    broadcast.roomTitle?.trim() ||
    "Trade Room"

  const sessionId =
    broadcast.status.broadcastSessionId ??
    broadcast.publisherSessionId ??
    getBroadcastPublisherCredentials()?.sessionId ??
    ""
  const activeRoomId =
    broadcast.roomId ?? getBroadcastPublisherCredentials()?.roomId ?? ""

  const endStream = async () => {
    if (!sessionId || !activeRoomId) return
    const creds = getBroadcastPublisherCredentials()
    const token = accessToken ?? creds?.accessToken ?? null
    await stopTradeRoomBroadcast({
      roomId: activeRoomId,
      sessionId,
      fetchStop:
        token
          ? async () => {
              await fetch("/api/livekit/broadcast/stop", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                  roomId: activeRoomId,
                  sessionId,
                }),
              })
            }
          : undefined,
    })
    setConfirmEnd(false)
    setTradeRoomBroadcastStudioPresentation("hidden")
  }

  const postModerationChatLine = async (text: string) => {
    if (!chatUserId) return
    await sendTradeRoomBroadcastChatMessage({
      userId: chatUserId,
      displayName: chatDisplayName,
      avatarUrl: chatAvatarUrl,
      text,
    })
  }

  const connLabel = connectionHeadline(broadcast.connectionState)
  const showRetry =
    broadcast.publisherCaptureDegraded ||
    broadcast.connectionState === ConnectionState.Disconnected ||
    Boolean(broadcast.broadcasterPreviewError)

  const statusBanner =
    broadcast.broadcasterPreviewError ??
    (broadcast.connectionState === ConnectionState.Reconnecting ||
    broadcast.connectionState === ConnectionState.SignalReconnecting
      ? "Reconnecting to LiveKit…"
      : broadcast.connectionState === ConnectionState.Disconnected
        ? "LiveKit disconnected. Retry capture or end the stream."
        : null)

  const videoColumnPrefix = broadcast.isPublishing ? (
    <div className="mb-2 shrink-0">
      <TradeRoomBroadcastDurationChrome
        expiresAt={broadcast.status.expiresAt}
        visible={broadcast.isPublishing}
      />
    </div>
  ) : null

  const videoColumnSuffix = (
    <div className="flex flex-col gap-2">
      <TradeRoomBroadcastHostToolbar
        showRetry={showRetry}
        onRetry={() => void retryTradeRoomBroadcasterCapture()}
        onRequestEnd={() => setConfirmEnd(true)}
      />
      {statusBanner ? (
        <p className="rounded-lg border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 py-2 text-sm text-[color:var(--tt-accent)]">
          {statusBanner}
        </p>
      ) : null}
      {broadcast.status.videoSource === "obs" ? (
        <TradeRoomObsPhaseStatus />
      ) : null}
    </div>
  )

  const obsHostPrivatePrep =
    broadcast.isPublishing &&
    broadcast.status.videoSource === "obs" &&
    broadcast.status.publicLive !== true

  if (broadcast.studioPresentation === "mini") {
    if (mobilePersistentBar) return null
    return (
      <TradeRoomBroadcastHostMiniPlayer
        className={`${miniPanelPosition} w-[min(300px,calc(100vw-24px))] overflow-hidden rounded-xl border shadow-2xl`}
        streamTitle={streamTitle}
        connLabel={connLabel}
        connectionClass={connectionStatusClass(broadcast.connectionState)}
        elapsedDisplay={elapsedDisplay}
        obsHostPrivatePrep={obsHostPrivatePrep}
        statusBanner={statusBanner}
        showRetry={showRetry}
        onRetry={() => void retryTradeRoomBroadcasterCapture()}
        onExpand={() => presentTradeRoomBroadcastStudio()}
        onRequestEnd={() => setConfirmEnd(true)}
        confirmEnd={confirmEnd}
        onConfirmEnd={() => void endStream()}
        onCancelEnd={() => setConfirmEnd(false)}
        isBusy={broadcast.isBusy}
        bindPreview={bindPreview}
      />
    )
  }

  return (
    <TradeRoomBroadcastStudioShell
      mode="host"
      title={broadcast.roomTitle ?? "Trade Room"}
      headerMeta={
        <>
          {obsHostPrivatePrep ? (
            <span className="tt-broadcast-prep-pill rounded-full px-2 py-0.5 text-xs font-bold">
              PREPARING
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded bg-[color:var(--tt-danger)] px-1.5 py-0.5 text-xs font-bold text-white">
              <Radio className="h-3 w-3" aria-hidden />
              LIVE
            </span>
          )}
          <span>{elapsedDisplay}</span>
          <span>
            {broadcast.localViewerCount} watching
            {obsHostPrivatePrep ? " (private)" : ""}
          </span>
          <span className={connectionStatusClass(broadcast.connectionState)}>
            {connLabel}
          </span>
        </>
      }
      headerActions={
        <button
          type="button"
          className="tt-v2-btn-secondary tt-trade-rooms-v2-header-icon-btn"
          aria-label="Minimize studio"
          onClick={() => setTradeRoomBroadcastStudioPresentation("mini")}
        >
          <Minimize2 size={18} />
        </button>
      }
      videoColumnPrefix={videoColumnPrefix}
      videoColumnSuffix={videoColumnSuffix}
      video={
        <video
          ref={bindPreview}
          data-tt-broadcast-media="true"
          className="h-full w-full object-contain"
          autoPlay
          muted
          playsInline
        />
      }
      sidebar={
        accessToken ? (
          <TradeRoomBroadcastHostSidebar
            accessToken={accessToken}
            className="h-full min-h-0"
            isBroadcaster
            canModerateStream
            canActOnTarget={(targetUserId) =>
              moderationUiCanActOnMember(moderationCtx, targetUserId)
            }
            canModerateLiveParticipants
            chat={{
              userId: chatUserId,
              displayName: chatDisplayName,
              avatarUrl: chatAvatarUrl,
              disabled: Boolean(profileLoading && !chatUserId),
              authLoading: profileLoading && !chatUserId,
            }}
            onModerationMessage={postModerationChatLine}
          />
        ) : null
      }
      confirmDialog={
        confirmEnd ? (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70 p-4">
            <div className="tt-broadcast-host-end-confirm max-w-sm rounded-xl p-4 shadow-xl">
              <h2 className="text-lg font-semibold text-[color:var(--tt-text)]">
                End broadcast?
              </h2>
              <p className="mt-2 text-sm text-[color:var(--tt-text-secondary)]">
                Ends the server session for everyone, revokes OBS/streaming credentials,
                and updates live discovery — even if LiveKit is disconnected.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  className="tt-v2-btn-secondary px-3 py-2 text-sm"
                  onClick={() => setConfirmEnd(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={broadcast.isBusy}
                  className="tt-v2-btn-destructive px-3 py-2 text-sm font-semibold disabled:opacity-50"
                  onClick={() => void endStream()}
                >
                  {broadcast.isBusy ? "Ending…" : "End broadcast"}
                </button>
              </div>
            </div>
          </div>
        ) : null
      }
    />
  )
}

export function TradeRoomBroadcastViewerHandControl({
  accessToken,
  userId,
}: {
  accessToken: string | null
  userId: string | null
}) {
  const broadcast = useTradeRoomBroadcast()
  if (!broadcast.isWatching || !accessToken || !userId) return null
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${
        broadcast.localHandRaised ? "bg-amber-400 text-black" : "bg-white/10 text-white"
      }`}
      onClick={() => void toggleTradeRoomBroadcastRaisedHand({ accessToken, userId })}
    >
      <Hand size={16} />
      {broadcast.localHandRaised ? "Lower hand" : "Raise hand"}
    </button>
  )
}
