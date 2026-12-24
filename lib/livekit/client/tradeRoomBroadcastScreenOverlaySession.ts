import {
  LocalAudioTrack,
  LocalVideoTrack,
  Track,
  isLocalTrack,
  type Room,
} from "livekit-client"
import {
  DisplayCaptureSwapUnsupportedError,
  isBroadcastScreenShareCancelled,
  isConcurrentBrowserDisplayCaptureBlocked,
  shouldRetryBrowserScreenShareWithoutAudio,
} from "./tradeRoomBroadcastScreenShareWhileLive.ts"
import { findLocalBroadcastVideoPublication } from "./tradeRoomBroadcastLocalPreview.ts"
import { BroadcastScreenOverlayCompositor } from "./tradeRoomBroadcastScreenOverlayCompositor.ts"
import {
  DEFAULT_SCREEN_CAMERA_OVERLAY_POSITION,
  type ScreenCameraOverlayPosition,
} from "./tradeRoomBroadcastScreenOverlayTypes.ts"
import { logBroadcast } from "./tradeRoomBroadcastDiagnostics.ts"
import {
  getBrowserDisplayMedia,
  type BrowserDisplayMediaConstraints,
} from "./tradeRoomBroadcastDisplayMediaCapture.ts"

export type EnableScreenCameraOverlayOptions = {
  reuseCameraTrack?: MediaStreamTrack
  preferredCameraDeviceId?: string | null
}

type OverlaySession = {
  compositor: BroadcastScreenOverlayCompositor
  /** Raw display capture — kept live for compositor + restore via replaceTrack. */
  screenTrack: MediaStreamTrack
  /** Existing screen-share publication; media track swapped to composite while overlay is on. */
  publishedScreenTrack: LocalVideoTrack
  cameraStream: MediaStream | null
  /** When false, camera track is borrowed from the live camera publication (do not stop on teardown). */
  releaseCameraTrackOnTeardown: boolean
  position: ScreenCameraOverlayPosition
  cameraVisible: boolean
  preferredCameraDeviceId: string | null
}

export type SwapBrowserScreenShareDisplaySourceResult = {
  /** Raw display video track now driving the program (overlay uses compositor input). */
  rawScreenTrack: MediaStreamTrack
  publicationSid: string | null
}

let session: OverlaySession | null = null
let overlaySessionEpoch = 0
let screenShareDisplaySwapInFlight: Promise<SwapBrowserScreenShareDisplaySourceResult> | null =
  null

/** True while a live surface swap is in progress (picker open or replaceTrack pending). */
export function isScreenShareDisplaySwapInFlight(): boolean {
  return screenShareDisplaySwapInFlight != null
}

/** Matches `BROWSER_SCREEN_SHARE_OPTS` — used for acquire-then-replace picker opens. */
/** Mirrors `BROWSER_SCREEN_SHARE_OPTS` for acquire-then-replace getDisplayMedia calls. */
export const BROWSER_DISPLAY_MEDIA_CAPTURE_OPTIONS = {
  video: true,
  audio: true,
  selfBrowserSurface: "include",
  surfaceSwitching: "include",
} as const

export type AcquireBrowserDisplayMedia = (
  options: BrowserDisplayMediaConstraints
) => Promise<MediaStream>

let acquireBrowserDisplayMediaImpl: AcquireBrowserDisplayMedia | null = null

/** Test seam for display capture during live surface swap. */
export function setAcquireBrowserDisplayMediaForTests(
  impl: AcquireBrowserDisplayMedia | null
): void {
  acquireBrowserDisplayMediaImpl = impl
}

/** Clears overlay/swap module state between Node regression tests. */
export function resetTradeRoomBroadcastScreenOverlaySessionForTests(): void {
  session = null
  overlaySessionEpoch = 0
  screenShareDisplaySwapInFlight = null
  acquireBrowserDisplayMediaImpl = null
}

function acquireBrowserDisplayMedia(
  options: BrowserDisplayMediaConstraints
): Promise<MediaStream> {
  const impl = acquireBrowserDisplayMediaImpl
  if (impl) return impl(options)
  return getBrowserDisplayMedia(options)
}

async function acquireReplacementDisplayStream(): Promise<MediaStream> {
  try {
    return await acquireBrowserDisplayMedia(BROWSER_DISPLAY_MEDIA_CAPTURE_OPTIONS)
  } catch (err) {
    if (shouldRetryBrowserScreenShareWithoutAudio(err)) {
      return await acquireBrowserDisplayMedia({
        ...BROWSER_DISPLAY_MEDIA_CAPTURE_OPTIONS,
        audio: false,
      })
    }
    throw err
  }
}

/** Publishes screen (+ optional tab audio) from a picker that can retain focus via CaptureController. */
export async function startBrowserScreenShareFromDisplayPicker(
  room: Room,
  options: BrowserDisplayMediaConstraints = BROWSER_DISPLAY_MEDIA_CAPTURE_OPTIONS
): Promise<void> {
  let stream: MediaStream
  try {
    stream = await acquireBrowserDisplayMedia(options)
  } catch (err) {
    if (shouldRetryBrowserScreenShareWithoutAudio(err)) {
      stream = await acquireBrowserDisplayMedia({ ...options, audio: false })
    } else {
      throw err
    }
  }

  const videoTrack = stream.getVideoTracks()[0]
  if (!videoTrack || videoTrack.readyState !== "live") {
    stopLiveMediaStreamTracks(stream.getTracks())
    throw new Error("Screen share was cancelled or no video track was published.")
  }

  const existingPub = findLocalBroadcastVideoPublication(room, "screen")
  const existing = existingPub?.track
  if (
    existing &&
    isLocalTrack(existing) &&
    existing.kind === Track.Kind.Video
  ) {
    await (existing as LocalVideoTrack).replaceTrack(videoTrack, {
      userProvidedTrack: true,
    })
  } else {
    await room.localParticipant.publishTrack(
      new LocalVideoTrack(videoTrack, undefined, true),
      { source: Track.Source.ScreenShare }
    )
  }

  const tabAudio = stream.getAudioTracks()[0] ?? null
  await reconcileScreenShareAudioAfterSwap(room, tabAudio, null)
  logBroadcast("browser screen share started (display picker)", {
    screenTrackId: videoTrack.id,
    hasTabAudio: Boolean(tabAudio),
  })
}

function findLocalScreenShareAudioPublication(room: Room) {
  return room.localParticipant.getTrackPublication(Track.Source.ScreenShareAudio)
}

async function reconcileScreenShareAudioAfterSwap(
  room: Room,
  newAudioTrack: MediaStreamTrack | null,
  previousAudioTrack: MediaStreamTrack | null
): Promise<void> {
  const audioPub = findLocalScreenShareAudioPublication(room)
  const published = audioPub?.track

  if (newAudioTrack && newAudioTrack.readyState === "live") {
    if (published && isLocalTrack(published) && published.kind === Track.Kind.Audio) {
      const localAudio = published as LocalAudioTrack
      logOverlayStep("replaceTrack → screen share audio", {
        publicationSid: audioPub?.trackSid ?? null,
        newAudioTrackId: newAudioTrack.id,
      })
      await localAudio.replaceTrack(newAudioTrack, { userProvidedTrack: true })
      if (
        previousAudioTrack &&
        previousAudioTrack !== newAudioTrack &&
        previousAudioTrack.readyState === "live"
      ) {
        stopLiveMediaStreamTracks([previousAudioTrack])
      }
      return
    }
    logOverlayStep("publish new screen share audio track", {
      newAudioTrackId: newAudioTrack.id,
    })
    await room.localParticipant.publishTrack(
      new LocalAudioTrack(newAudioTrack, undefined, true),
      { source: Track.Source.ScreenShareAudio }
    )
    if (previousAudioTrack && previousAudioTrack.readyState === "live") {
      stopLiveMediaStreamTracks([previousAudioTrack])
    }
    return
  }

  if (published) {
    logOverlayStep("unpublish screen share audio — new source has no tab audio")
    try {
      await room.localParticipant.unpublishTrack(published, true)
    } catch (err) {
      logOverlayStep("unpublish screen share audio failed", mediaTrackErrorFields(err))
    }
  }
  if (previousAudioTrack && previousAudioTrack.readyState === "live") {
    stopLiveMediaStreamTracks([previousAudioTrack])
  }
}

/** Bumped whenever overlay/capture state is torn down — async enable paths can ignore stale work. */
export function getScreenOverlaySessionEpoch(): number {
  return overlaySessionEpoch
}

function bumpOverlaySessionEpoch(): void {
  overlaySessionEpoch += 1
}

/** Test hook: simulate overlay/broadcast teardown while a surface swap is pending. */
export function bumpScreenOverlaySessionEpochForTests(): void {
  bumpOverlaySessionEpoch()
}

async function rollbackCommittedVideoSwap(params: {
  published: LocalVideoTrack
  previousRawScreen: MediaStreamTrack
  overlayCompositor: BroadcastScreenOverlayCompositor | null
  overlaySessionActive: OverlaySession | null
}): Promise<void> {
  const { published, previousRawScreen, overlayCompositor, overlaySessionActive } = params
  if (previousRawScreen.readyState !== "live") {
    logOverlayStep("video swap rollback skipped — previous screen ended")
    return
  }
  try {
    if (overlaySessionActive && overlayCompositor) {
      await overlayCompositor.replaceScreenTrack(previousRawScreen)
      overlaySessionActive.screenTrack = previousRawScreen
    } else {
      await published.replaceTrack(previousRawScreen, { userProvidedTrack: true })
    }
    logOverlayStep("video swap rolled back to previous screen capture")
  } catch (err) {
    logOverlayStep("video swap rollback failed", mediaTrackErrorFields(err))
    throw err instanceof Error
      ? err
      : new Error("Could not restore the previous screen capture.")
  }
}

export function stopLiveMediaStreamTracks(
  tracks: Iterable<MediaStreamTrack>
): number {
  let stopped = 0
  for (const track of tracks) {
    if (track.readyState === "live") {
      try {
        track.stop()
        stopped += 1
      } catch {
        // ignore stale stop
      }
    }
  }
  return stopped
}

function isLocalScreenShareSource(source: Track.Source): boolean {
  return (
    source === Track.Source.ScreenShare ||
    source === Track.Source.ScreenShareAudio
  )
}

function collectLocalScreenShareMediaTracks(room: Room): MediaStreamTrack[] {
  const out: MediaStreamTrack[] = []
  const seen = new Set<string>()
  for (const pub of room.localParticipant.videoTrackPublications.values()) {
    if (!isLocalScreenShareSource(pub.source)) continue
    for (const media of [
      pub.track?.mediaStreamTrack,
      pub.videoTrack?.mediaStreamTrack,
    ]) {
      if (!media || seen.has(media.id)) continue
      seen.add(media.id)
      out.push(media)
    }
  }
  return out
}

/**
 * Stops overlay compositor + owned display/PiP tracks and unpublishes local screen share.
 * Safe to call more than once (idempotent via session clear + track readyState).
 */
export async function releaseBrowserScreenShareCapture(
  room: Room | null | undefined,
  options?: { stopDisplayCapture?: boolean }
): Promise<void> {
  const stopDisplay = options?.stopDisplayCapture !== false
  bumpOverlaySessionEpoch()
  const s = session
  session = null

  if (s) {
    s.compositor.stop()
    releaseOverlayCameraTrack(s)
    if (stopDisplay) {
      stopLiveMediaStreamTracks([s.screenTrack])
    }
    logBroadcast("screen capture overlay released", {
      stopDisplayCapture: stopDisplay,
      screenTrackId: s.screenTrack.id,
      screenReadyState: s.screenTrack.readyState,
    })
  }

  if (stopDisplay && room) {
    const before = collectLocalScreenShareMediaTracks(room)
    try {
      await room.localParticipant.setScreenShareEnabled(false)
    } catch (err) {
      logOverlayStep("setScreenShareEnabled(false) failed", mediaTrackErrorFields(err))
    }
    const after = collectLocalScreenShareMediaTracks(room)
    const stopped = stopLiveMediaStreamTracks([...before, ...after])
    logBroadcast("local screen share tracks stopped", {
      trackCount: stopped,
    })
  }
}

function logOverlayStep(
  step: string,
  details?: Record<string, unknown>
): void {
  logBroadcast(`screen overlay step — ${step}`, details)
}

function mediaTrackErrorFields(err: unknown): Record<string, unknown> {
  if (err instanceof DOMException) {
    return { errorName: err.name, message: err.message, code: err.code }
  }
  if (err instanceof Error) {
    return { errorName: err.name, message: err.message }
  }
  return { message: String(err) }
}

export function getScreenOverlaySessionActive(): boolean {
  return session != null
}

export function getScreenOverlayPosition(): ScreenCameraOverlayPosition {
  return session?.position ?? DEFAULT_SCREEN_CAMERA_OVERLAY_POSITION
}

export function isScreenOverlayCameraVisible(): boolean {
  return session?.cameraVisible === true
}

export function getScreenOverlayRawScreenTrack(): MediaStreamTrack | null {
  const track = session?.screenTrack
  return track?.readyState === "live" ? track : null
}

export async function stopScreenCameraOverlaySession(
  room?: Room | null
): Promise<void> {
  await releaseBrowserScreenShareCapture(room ?? null, {
    stopDisplayCapture: true,
  })
}

function resolvePublishedScreenVideoTrack(room: Room): {
  published: LocalVideoTrack
  rawScreenTrack: MediaStreamTrack
} {
  if (session?.publishedScreenTrack && session.screenTrack.readyState === "live") {
    return {
      published: session.publishedScreenTrack,
      rawScreenTrack: session.screenTrack,
    }
  }

  const pub = findLocalBroadcastVideoPublication(room, "screen")
  const track = pub?.track
  if (
    !track ||
    !isLocalTrack(track) ||
    track.kind !== Track.Kind.Video
  ) {
    throw new Error("No published local screen-share track is available for overlay.")
  }
  const published = track as LocalVideoTrack
  const raw = published.mediaStreamTrack
  if (!raw || raw.readyState !== "live") {
    throw new Error("Screen share track is not live.")
  }
  return { published, rawScreenTrack: raw }
}

async function acquireCameraTrack(
  preferredDeviceId?: string | null
): Promise<MediaStreamTrack> {
  logOverlayStep("camera getUserMedia start", {
    deviceId: preferredDeviceId ?? null,
  })
  try {
    const video: MediaTrackConstraints = preferredDeviceId
      ? {
          deviceId: { exact: preferredDeviceId },
          width: { ideal: 640 },
          height: { ideal: 360 },
          frameRate: { ideal: 24, max: 30 },
        }
      : {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 360 },
          frameRate: { ideal: 24, max: 30 },
        }
    const stream = await navigator.mediaDevices.getUserMedia({
      video,
      audio: false,
    })
    const track = stream.getVideoTracks()[0]
    if (!track) {
      stream.getTracks().forEach((t) => t.stop())
      throw new Error("No camera video track was returned.")
    }
    logOverlayStep("camera getUserMedia ok", {
      trackId: track.id,
      readyState: track.readyState,
      label: track.label,
    })
    return track
  } catch (err) {
    logOverlayStep("camera getUserMedia failed", mediaTrackErrorFields(err))
    const msg =
      err instanceof Error ? err.message : "Could not open the camera for overlay."
    throw new Error(msg)
  }
}

/**
 * Composite screen + camera and swap onto the existing screen-share publication via replaceTrack
 * (does not unpublish — avoids stopLocalTrackOnUnpublish killing display capture).
 */
function releaseOverlayCameraTrack(s: OverlaySession): void {
  if (s.releaseCameraTrackOnTeardown) {
    s.cameraStream?.getTracks().forEach((t) => t.stop())
  }
  s.cameraStream = null
}

export async function enableScreenCameraOverlay(
  room: Room,
  position: ScreenCameraOverlayPosition = DEFAULT_SCREEN_CAMERA_OVERLAY_POSITION,
  options?: EnableScreenCameraOverlayOptions
): Promise<void> {
  const enableEpoch = overlaySessionEpoch
  if (session) {
    session.position = position
    session.compositor.setPosition(position)
    session.compositor.setShowCamera(true)
    session.cameraVisible = true
    return
  }

  const { published, rawScreenTrack } = resolvePublishedScreenVideoTrack(room)
  logOverlayStep("resolved screen publication", {
    trackSid: published.sid ?? null,
    screenTrackId: rawScreenTrack.id,
    screenReadyState: rawScreenTrack.readyState,
  })

  let cameraStream: MediaStream | null = null
  let releaseCameraTrackOnTeardown = true
  let cameraTrack: MediaStreamTrack
  const reuse = options?.reuseCameraTrack
  if (reuse && reuse.readyState === "live") {
    cameraTrack = reuse
    releaseCameraTrackOnTeardown = false
    logOverlayStep("reusing live camera publication track", {
      trackId: reuse.id,
      label: reuse.label,
    })
  } else {
    cameraTrack = await acquireCameraTrack(options?.preferredCameraDeviceId)
    cameraStream = new MediaStream([cameraTrack])
  }

  const compositor = new BroadcastScreenOverlayCompositor({
    screenTrack: rawScreenTrack,
    cameraTrack,
    position,
    showCamera: true,
  })

  let compositeMedia: MediaStreamTrack
  try {
    logOverlayStep("compositor start")
    compositeMedia = await compositor.start()
    await compositor.warmupFrames(2)
    const health = compositor.getHealth()
    logOverlayStep("compositor warmup done", health)
    if (compositeMedia.readyState !== "live") {
      throw new Error(
        `Composite captureStream track is not live (readyState=${compositeMedia.readyState}).`
      )
    }
  } catch (err) {
    compositor.stop()
    if (releaseCameraTrackOnTeardown) {
      cameraStream?.getTracks().forEach((t) => t.stop())
    }
    logOverlayStep("compositor failed", mediaTrackErrorFields(err))
    throw err
  }

  try {
    logOverlayStep("replaceTrack → composite", {
      publicationSid: published.sid ?? null,
      compositeTrackId: compositeMedia.id,
    })
    await published.replaceTrack(compositeMedia, { userProvidedTrack: true })
    logOverlayStep("replaceTrack ok", {
      publicationSid: published.sid ?? null,
      publishedMediaId: published.mediaStreamTrack.id,
      compositeTrackId: compositeMedia.id,
      compositeReadyState: compositeMedia.readyState,
    })
    logBroadcast("browser screen program replaceTrack (viewers should resync program)", {
      publicationSid: published.sid ?? null,
      videoSource: "screen",
    })
  } catch (err) {
    compositor.stop()
    if (releaseCameraTrackOnTeardown) {
      cameraStream?.getTracks().forEach((t) => t.stop())
    }
    logOverlayStep("replaceTrack failed", mediaTrackErrorFields(err))
    throw err instanceof Error
      ? err
      : new Error("Could not publish the composed screen overlay.")
  }

  session = {
    compositor,
    screenTrack: rawScreenTrack,
    publishedScreenTrack: published,
    cameraStream,
    releaseCameraTrackOnTeardown,
    position,
    cameraVisible: true,
    preferredCameraDeviceId: options?.preferredCameraDeviceId ?? null,
  }
  if (enableEpoch !== overlaySessionEpoch) {
    compositor.stop()
    releaseOverlayCameraTrack({
      compositor,
      screenTrack: rawScreenTrack,
      publishedScreenTrack: published,
      cameraStream,
      releaseCameraTrackOnTeardown,
      position,
      cameraVisible: true,
      preferredCameraDeviceId: options?.preferredCameraDeviceId ?? null,
    })
    stopLiveMediaStreamTracks([rawScreenTrack, compositeMedia])
    session = null
    throw new Error("Screen overlay was cancelled before publish finished.")
  }
  logBroadcast("screen overlay enabled", { position, trackSid: published.sid ?? null })
}

export async function setScreenOverlayCameraVisible(
  room: Room,
  visible: boolean
): Promise<void> {
  if (!session) {
    if (visible) {
      await enableScreenCameraOverlay(room)
    }
    return
  }

  session.cameraVisible = visible
  session.compositor.setShowCamera(visible)

  if (!visible) {
    if (session.releaseCameraTrackOnTeardown) {
      session.cameraStream?.getTracks().forEach((t) => t.stop())
    }
    session.cameraStream = null
    session.compositor.setCameraTrack(null)
    return
  }

  if (!session.cameraStream || session.cameraStream.getVideoTracks().length === 0) {
    const cameraTrack = await acquireCameraTrack(session.preferredCameraDeviceId)
    session.cameraStream = new MediaStream([cameraTrack])
    session.releaseCameraTrackOnTeardown = true
    session.compositor.setCameraTrack(cameraTrack)
    session.compositor.setShowCamera(true)
  }
}

export async function refreshScreenOverlayCameraDevice(
  preferredDeviceId: string | null
): Promise<void> {
  if (!session) return
  session.preferredCameraDeviceId = preferredDeviceId
  session.compositor.setShowCamera(false)
  if (session.releaseCameraTrackOnTeardown) {
    session.cameraStream?.getTracks().forEach((t) => t.stop())
  }
  session.cameraStream = null
  session.compositor.setCameraTrack(null)

  if (!session.cameraVisible) {
    return
  }

  const cameraTrack = await acquireCameraTrack(preferredDeviceId)
  session.cameraStream = new MediaStream([cameraTrack])
  session.releaseCameraTrackOnTeardown = true
  session.compositor.setCameraTrack(cameraTrack)
  session.compositor.setShowCamera(true)
}

export async function setScreenCameraOverlayPosition(
  _room: Room,
  position: ScreenCameraOverlayPosition
): Promise<void> {
  if (!session) return
  session.position = position
  session.compositor.setPosition(position)
  logBroadcast("screen overlay position", { position })
}

export async function disableScreenCameraOverlay(room: Room): Promise<void> {
  if (!session) return

  const { screenTrack, publishedScreenTrack, compositor } = session
  try {
    logOverlayStep("replaceTrack → raw screen restore", {
      screenTrackId: screenTrack.id,
      screenReadyState: screenTrack.readyState,
    })
    if (screenTrack.readyState === "live") {
      await publishedScreenTrack.replaceTrack(screenTrack, {
        userProvidedTrack: true,
      })
    } else {
      logOverlayStep("raw screen track ended — cannot restore", {
        screenReadyState: screenTrack.readyState,
      })
    }
  } catch (err) {
    logOverlayStep("replaceTrack restore failed", mediaTrackErrorFields(err))
    throw err
  } finally {
    const active = session
    compositor.stop()
    if (active) {
      releaseOverlayCameraTrack(active)
    }
    session = null
    bumpOverlaySessionEpoch()
    logBroadcast("screen overlay disabled")
  }
}

/**
 * Acquire a replacement display capture and swap it onto the existing screen-share
 * publication via replaceTrack (or compositor input) without unpublishing first.
 */
export type SwapBrowserScreenShareDisplaySourceOptions = {
  /** Called immediately before the previous raw display track is stopped after a successful swap. */
  beforeStopPreviousCapture?: () => void
}

export async function swapBrowserScreenShareDisplaySource(
  room: Room,
  options?: SwapBrowserScreenShareDisplaySourceOptions
): Promise<SwapBrowserScreenShareDisplaySourceResult> {
  if (screenShareDisplaySwapInFlight) {
    return screenShareDisplaySwapInFlight
  }

  const run = async (): Promise<SwapBrowserScreenShareDisplaySourceResult> => {
    const swapEpoch = overlaySessionEpoch
    const { published, rawScreenTrack: previousRawScreen } =
      resolvePublishedScreenVideoTrack(room)
    const previousAudio =
      findLocalScreenShareAudioPublication(room)?.track?.mediaStreamTrack ?? null
    const overlayCompositor = session?.compositor ?? null

    let replacementStream: MediaStream | null = null
    try {
      replacementStream = await acquireReplacementDisplayStream()
    } catch (err) {
      if (isBroadcastScreenShareCancelled(err)) {
        throw err
      }
      if (isConcurrentBrowserDisplayCaptureBlocked(err)) {
        throw new DisplayCaptureSwapUnsupportedError()
      }
      throw err
    }

    if (swapEpoch !== overlaySessionEpoch) {
      stopLiveMediaStreamTracks(replacementStream.getTracks())
      throw new Error("Screen share surface change was cancelled.")
    }

    const newRawScreen = replacementStream.getVideoTracks()[0]
    if (!newRawScreen || newRawScreen.readyState !== "live") {
      stopLiveMediaStreamTracks(replacementStream.getTracks())
      throw new Error("The selected screen source did not provide a live video track.")
    }

    const newAudio = replacementStream.getAudioTracks()[0] ?? null
    for (const track of replacementStream.getTracks()) {
      if (track !== newRawScreen && track !== newAudio) {
        stopLiveMediaStreamTracks([track])
      }
    }

    const publicationSid = published.sid ?? null
    let videoSwapCommitted = false

    try {
      if (session && overlayCompositor) {
        logOverlayStep("compositor replace screen input (publication unchanged)", {
          publicationSid,
          previousScreenTrackId: previousRawScreen.id,
          newScreenTrackId: newRawScreen.id,
        })
        await overlayCompositor.replaceScreenTrack(newRawScreen)
        session.screenTrack = newRawScreen
      } else {
        logOverlayStep("replaceTrack → new raw screen", {
          publicationSid,
          previousScreenTrackId: previousRawScreen.id,
          newScreenTrackId: newRawScreen.id,
        })
        await published.replaceTrack(newRawScreen, { userProvidedTrack: true })
        logBroadcast("browser screen program replaceTrack (viewers should resync program)", {
          publicationSid,
          videoSource: "screen",
        })
      }
      videoSwapCommitted = true

      try {
        await reconcileScreenShareAudioAfterSwap(room, newAudio, previousAudio)
      } catch (audioErr) {
        if (
          previousRawScreen !== newRawScreen &&
          previousRawScreen.readyState === "live"
        ) {
          options?.beforeStopPreviousCapture?.()
          stopLiveMediaStreamTracks([previousRawScreen])
        }
        if (newAudio && newAudio.readyState === "live") {
          stopLiveMediaStreamTracks([newAudio])
        }
        logOverlayStep("screen share audio reconcile failed after video swap", {
          ...mediaTrackErrorFields(audioErr),
          keepNewVideoTrackId: newRawScreen.id,
        })
        throw audioErr
      }

      if (swapEpoch !== overlaySessionEpoch) {
        await rollbackCommittedVideoSwap({
          published,
          previousRawScreen,
          overlayCompositor,
          overlaySessionActive: session,
        })
        stopLiveMediaStreamTracks([newRawScreen, ...(newAudio ? [newAudio] : [])])
        throw new Error("Screen share surface change was cancelled.")
      }

      if (previousRawScreen !== newRawScreen && previousRawScreen.readyState === "live") {
        options?.beforeStopPreviousCapture?.()
        stopLiveMediaStreamTracks([previousRawScreen])
      }

      return { rawScreenTrack: newRawScreen, publicationSid }
    } catch (err) {
      if (!videoSwapCommitted) {
        stopLiveMediaStreamTracks([
          newRawScreen,
          ...(newAudio ? [newAudio] : []),
        ])
      }
      throw err
    }
  }

  const flight = run()
  screenShareDisplaySwapInFlight = flight
  void flight
    .finally(() => {
      if (screenShareDisplaySwapInFlight === flight) {
        screenShareDisplaySwapInFlight = null
      }
    })
    .catch(() => {})
  return flight
}
