import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it, afterEach } from "node:test"
import { LocalAudioTrack, LocalVideoTrack, Track } from "livekit-client"

class TestMediaStreamTrack extends EventTarget {
  id: string
  kind: "video" | "audio"
  readyState: MediaStreamTrackState
  enabled = true
  constructor(id: string, kind: "video" | "audio") {
    super()
    this.id = id
    this.kind = kind
    this.readyState = "live"
  }
  getConstraints(): MediaTrackConstraints {
    return {}
  }
  stop(): void {
    this.readyState = "ended"
  }
}

if (typeof globalThis.MediaStreamTrack === "undefined") {
  globalThis.MediaStreamTrack = TestMediaStreamTrack as typeof MediaStreamTrack
}

if (typeof globalThis.MediaStream === "undefined") {
  class TestMediaStream {
    private readonly tracks: MediaStreamTrack[]
    constructor(tracks: MediaStreamTrack[]) {
      this.tracks = tracks
    }
    getVideoTracks(): MediaStreamTrack[] {
      return this.tracks.filter((t) => t.kind === "video")
    }
    getAudioTracks(): MediaStreamTrack[] {
      return this.tracks.filter((t) => t.kind === "audio")
    }
    getTracks(): MediaStreamTrack[] {
      return [...this.tracks]
    }
  }
  globalThis.MediaStream = TestMediaStream as typeof MediaStream
}
import {
  isConcurrentBrowserDisplayCaptureBlocked,
  isBroadcastScreenShareCancelled,
} from "./tradeRoomBroadcastScreenShareWhileLive.ts"
import {
  bumpScreenOverlaySessionEpochForTests,
  resetTradeRoomBroadcastScreenOverlaySessionForTests,
  setAcquireBrowserDisplayMediaForTests,
  swapBrowserScreenShareDisplaySource,
} from "./tradeRoomBroadcastScreenOverlaySession.ts"

function mockMediaTrack(
  id: string,
  kind: "video" | "audio",
  readyState: MediaStreamTrackState = "live"
): MediaStreamTrack {
  const track = new TestMediaStreamTrack(id, kind)
  if (readyState === "ended") {
    track.stop()
  }
  return track as MediaStreamTrack
}

function mockVideoTrack(id: string, readyState: MediaStreamTrackState = "live") {
  return mockMediaTrack(id, "video", readyState)
}

function mockAudioTrack(id: string) {
  return mockMediaTrack(id, "audio", "live")
}

function createMockRoom(params: {
  publishedVideo: {
    sid: string
    media: MediaStreamTrack
    replaceTrack: (t: MediaStreamTrack) => Promise<void>
  }
  screenShareAudio?: {
    replaceTrack: (t: MediaStreamTrack) => Promise<void>
    unpublish?: () => Promise<void>
  }
}) {
  const publishedVideo = new LocalVideoTrack(
    params.publishedVideo.media,
    undefined,
    true
  )
  publishedVideo.sid = params.publishedVideo.sid
  publishedVideo.replaceTrack = async (
    track: MediaStreamTrack,
    _options?: { userProvidedTrack?: boolean }
  ) => {
    await params.publishedVideo.replaceTrack(track)
  }

  const videoPubs = new Map([
    [
      "screen",
      {
        source: Track.Source.ScreenShare,
        trackSid: params.publishedVideo.sid,
        track: publishedVideo,
      },
    ],
  ])
  const audioPubs = new Map()
  if (params.screenShareAudio) {
    const publishedAudio = new LocalAudioTrack(mockAudioTrack("old-tab-audio"), undefined, true)
    publishedAudio.replaceTrack = async (track: MediaStreamTrack) => {
      await params.screenShareAudio!.replaceTrack(track)
    }
    audioPubs.set("ssa", {
      source: Track.Source.ScreenShareAudio,
      trackSid: "ssa-1",
      track: publishedAudio,
    })
  }
  return {
    localParticipant: {
      videoTrackPublications: { values: () => videoPubs.values() },
      audioTrackPublications: { values: () => audioPubs.values() },
      getTrackPublication(source: Track.Source) {
        if (source === Track.Source.ScreenShareAudio) {
          return audioPubs.get("ssa")
        }
        return undefined
      },
      publishTrack: async () => [{ source: Track.Source.ScreenShareAudio }],
      unpublishTrack: params.screenShareAudio?.unpublish ?? (async () => {}),
    },
  } as never
}

describe("concurrent display capture detection", () => {
  it("recognizes InvalidStateError and active-capturer messages", () => {
    assert.equal(
      isConcurrentBrowserDisplayCaptureBlocked(
        new DOMException("already capturing", "InvalidStateError")
      ),
      true
    )
    assert.equal(
      isConcurrentBrowserDisplayCaptureBlocked(
        new Error("Another capturer is already active")
      ),
      true
    )
    assert.equal(
      isConcurrentBrowserDisplayCaptureBlocked(
        new DOMException("denied", "NotAllowedError")
      ),
      false
    )
  })
})

describe("switchTradeRoomBroadcastScreenShareSurface wiring", () => {
  it("uses acquire-then-replace without unpublishing on picker open", () => {
    const store = readFileSync(
      new URL("./tradeRoomBroadcastStore.ts", import.meta.url),
      "utf8"
    )
    const start = store.indexOf(
      "export async function switchTradeRoomBroadcastScreenShareSurface"
    )
    const end = store.indexOf(
      "export async function stopTradeRoomBroadcastScreenShareWhileLive",
      start
    )
    assert.ok(start >= 0 && end > start)
    const fn = store.slice(start, end)
    assert.match(fn, /swapBrowserScreenShareDisplaySource/)
    assert.doesNotMatch(fn, /releaseBrowserScreenShareCapture/)
    assert.doesNotMatch(
      fn,
      /promptBrowserScreenShareWithOverlay/
    )
  })
})

describe("swapBrowserScreenShareDisplaySource", () => {
  afterEach(() => {
    resetTradeRoomBroadcastScreenOverlaySessionForTests()
  })

  it("keeps publication and replaces video only after acquisition", async () => {
    const oldScreen = mockVideoTrack("screen-old")
    const newScreen = mockVideoTrack("screen-new")
    const calls: string[] = []
    let replaceCount = 0

    const room = createMockRoom({
      publishedVideo: {
        sid: "pub-screen-1",
        media: oldScreen,
        replaceTrack: async (track) => {
          calls.push(`replace:${track.id}`)
          replaceCount += 1
          assert.equal(oldScreen.readyState, "live")
        },
      },
    })

    setAcquireBrowserDisplayMediaForTests(async () => {
      calls.push("acquire")
      return new MediaStream([newScreen])
    })

    const result = await swapBrowserScreenShareDisplaySource(room)
    assert.deepEqual(calls, ["acquire", "replace:screen-new"])
    assert.equal(replaceCount, 1)
    assert.equal(result.publicationSid, "pub-screen-1")
    assert.equal(result.rawScreenTrack.id, "screen-new")
    assert.equal(oldScreen.readyState, "ended")
  })

  it("preserves original capture when the picker is cancelled", async () => {
    const oldScreen = mockVideoTrack("screen-old")
    let replaceCount = 0

    const room = createMockRoom({
      publishedVideo: {
        sid: "pub-screen-1",
        media: oldScreen,
        replaceTrack: async () => {
          replaceCount += 1
        },
      },
    })

    setAcquireBrowserDisplayMediaForTests(async () => {
      throw new DOMException("cancelled", "AbortError")
    })

    await assert.rejects(
      () => swapBrowserScreenShareDisplaySource(room),
      (err) => isBroadcastScreenShareCancelled(err)
    )
    assert.equal(replaceCount, 0)
    assert.equal(oldScreen.readyState, "live")
  })

  it("reconciles tab audio with replaceTrack on the audio publication", async () => {
    const oldScreen = mockVideoTrack("screen-old")
    const newScreen = mockVideoTrack("screen-new")
    const newAudio = mockAudioTrack("tab-audio-new")
    let audioReplaced = false

    const room = createMockRoom({
      publishedVideo: {
        sid: "pub-screen-1",
        media: oldScreen,
        replaceTrack: async () => {},
      },
      screenShareAudio: {
        replaceTrack: async (track) => {
          audioReplaced = true
          assert.equal(track.id, "tab-audio-new")
        },
      },
    })

    setAcquireBrowserDisplayMediaForTests(
      async () => new MediaStream([newScreen, newAudio])
    )

    await swapBrowserScreenShareDisplaySource(room)
    assert.equal(audioReplaced, true)
  })

  it("serializes concurrent swap attempts into one replacement", async () => {
    const oldScreen = mockVideoTrack("screen-old")
    const newScreen = mockVideoTrack("screen-new")
    let acquireCount = 0
    let replaceCount = 0

    const room = createMockRoom({
      publishedVideo: {
        sid: "pub-screen-1",
        media: oldScreen,
        replaceTrack: async () => {
          replaceCount += 1
        },
      },
    })

    setAcquireBrowserDisplayMediaForTests(async () => {
      acquireCount += 1
      await new Promise((r) => setTimeout(r, 20))
      return new MediaStream([newScreen])
    })

    const [a, b] = await Promise.all([
      swapBrowserScreenShareDisplaySource(room),
      swapBrowserScreenShareDisplaySource(room),
    ])
    assert.equal(acquireCount, 1)
    assert.equal(replaceCount, 1)
    assert.equal(a.rawScreenTrack.id, b.rawScreenTrack.id)
  })

  it("invokes beforeStopPreviousCapture before stopping the old screen track", async () => {
    const oldScreen = mockVideoTrack("screen-old")
    const newScreen = mockVideoTrack("screen-new")
    const order: string[] = []

    const room = createMockRoom({
      publishedVideo: {
        sid: "pub-screen-1",
        media: oldScreen,
        replaceTrack: async () => {
          order.push("replace")
        },
      },
    })

    setAcquireBrowserDisplayMediaForTests(async () => new MediaStream([newScreen]))

    await swapBrowserScreenShareDisplaySource(room, {
      beforeStopPreviousCapture: () => {
        order.push("invalidate")
        assert.equal(oldScreen.readyState, "live")
      },
    })
    assert.deepEqual(order, ["replace", "invalidate"])
    assert.equal(oldScreen.readyState, "ended")
  })

  it("does not replace video while display acquisition is still pending", async () => {
    const oldScreen = mockVideoTrack("screen-old")
    const newScreen = mockVideoTrack("screen-new")
    let replaceCount = 0

    const room = createMockRoom({
      publishedVideo: {
        sid: "pub-screen-1",
        media: oldScreen,
        replaceTrack: async () => {
          replaceCount += 1
        },
      },
    })

    let releaseAcquire!: () => void
    const acquireGate = new Promise<void>((resolve) => {
      releaseAcquire = resolve
    })

    setAcquireBrowserDisplayMediaForTests(async () => {
      await acquireGate
      return new MediaStream([newScreen])
    })

    const pending = swapBrowserScreenShareDisplaySource(room)
    await new Promise((r) => setTimeout(r, 15))
    assert.equal(replaceCount, 0)
    assert.equal(oldScreen.readyState, "live")
    releaseAcquire()
    await pending
    assert.equal(replaceCount, 1)
  })

  it("discards late acquisition when overlay epoch changes during picker wait", async () => {
    const oldScreen = mockVideoTrack("screen-old")
    const newScreen = mockVideoTrack("screen-new")
    let replaceCount = 0

    const room = createMockRoom({
      publishedVideo: {
        sid: "pub-screen-1",
        media: oldScreen,
        replaceTrack: async () => {
          replaceCount += 1
        },
      },
    })

    setAcquireBrowserDisplayMediaForTests(async () => {
      await new Promise((r) => setTimeout(r, 15))
      bumpScreenOverlaySessionEpochForTests()
      return new MediaStream([newScreen])
    })

    await assert.rejects(() => swapBrowserScreenShareDisplaySource(room))
    assert.equal(replaceCount, 0)
    assert.equal(oldScreen.readyState, "live")
    assert.equal(newScreen.readyState, "ended")
  })

  it("keeps the new video track live when tab-audio reconciliation fails", async () => {
    const oldScreen = mockVideoTrack("screen-old")
    const newScreen = mockVideoTrack("screen-new")
    const newAudio = mockAudioTrack("tab-audio-new")
    let videoReplaceCount = 0
    let publishedVideoTrackId: string | null = null

    const publishedVideo = new LocalVideoTrack(oldScreen, undefined, true)
    publishedVideo.sid = "pub-screen-1"
    publishedVideo.replaceTrack = async (track: MediaStreamTrack) => {
      videoReplaceCount += 1
      publishedVideoTrackId = track.id
    }

    const videoPubs = new Map([
      [
        "screen",
        {
          source: Track.Source.ScreenShare,
          trackSid: "pub-screen-1",
          track: publishedVideo,
        },
      ],
    ])
    const publishedAudio = new LocalAudioTrack(mockAudioTrack("old-tab"), undefined, true)
    publishedAudio.replaceTrack = async () => {
      throw new Error("tab audio publish rejected")
    }
    const audioPubs = new Map([
      [
        "ssa",
        {
          source: Track.Source.ScreenShareAudio,
          trackSid: "ssa-1",
          track: publishedAudio,
        },
      ],
    ])
    const room = {
      localParticipant: {
        videoTrackPublications: { values: () => videoPubs.values() },
        audioTrackPublications: { values: () => audioPubs.values() },
        getTrackPublication(source: Track.Source) {
          if (source === Track.Source.ScreenShareAudio) return audioPubs.get("ssa")
          return undefined
        },
        publishTrack: async () => [],
        unpublishTrack: async () => {},
      },
    } as never

    setAcquireBrowserDisplayMediaForTests(
      async () => new MediaStream([newScreen, newAudio])
    )

    await assert.rejects(() => swapBrowserScreenShareDisplaySource(room))
    assert.equal(videoReplaceCount, 1)
    assert.equal(publishedVideoTrackId, "screen-new")
    assert.equal(newScreen.readyState, "live")
    assert.equal(oldScreen.readyState, "ended")
    assert.equal(newAudio.readyState, "ended")
  })
})