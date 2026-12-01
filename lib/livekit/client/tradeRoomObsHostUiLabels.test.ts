import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  tradeRoomObsHostUiPhaseLabel,
  tradeRoomObsStudioPhaseLabel,
} from "@/lib/livekit/client/tradeRoomObsHostUiLabels"

describe("tradeRoomObsHostUiLabels", () => {
  it("maps host ui phases", () => {
    assert.equal(tradeRoomObsHostUiPhaseLabel("waiting_for_encoder"), "Waiting for OBS")
    assert.equal(tradeRoomObsHostUiPhaseLabel("public"), "Live to room")
    assert.equal(tradeRoomObsHostUiPhaseLabel(null), null)
  })

  it("maps obs studio phases", () => {
    assert.equal(tradeRoomObsStudioPhaseLabel("creating_ingress"), "Retrieving credentials…")
    assert.equal(tradeRoomObsStudioPhaseLabel("preview_ready"), "Private preview ready")
  })
})