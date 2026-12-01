import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { ConnectionState } from "livekit-client"
import { tradeRoomGeneralVoiceConnectionLabel } from "@/lib/livekit/client/tradeRoomGeneralVoiceConnectionLabel"

describe("tradeRoomGeneralVoiceConnectionLabel", () => {
  it("describes listen-only and moderator mute", () => {
    assert.equal(
      tradeRoomGeneralVoiceConnectionLabel({
        connectionState: ConnectionState.Connected,
        canPublish: false,
        isBusy: false,
        micPublishRestricted: false,
        isMicrophoneEnabled: false,
      }),
      "Connected · Listen only"
    )
    assert.equal(
      tradeRoomGeneralVoiceConnectionLabel({
        connectionState: ConnectionState.Connected,
        canPublish: true,
        isBusy: false,
        micPublishRestricted: true,
        isMicrophoneEnabled: false,
      }),
      "Connected · Muted by moderator"
    )
  })
})