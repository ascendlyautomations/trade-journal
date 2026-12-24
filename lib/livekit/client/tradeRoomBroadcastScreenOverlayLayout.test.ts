import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  broadcastCompositeCanvasSize,
  screenContentLetterboxRect,
  screenOverlayPipRect,
  screenOverlayPipSize,
} from "./tradeRoomBroadcastScreenOverlayLayout.ts"

describe("tradeRoomBroadcastScreenOverlayLayout", () => {
  it("uses fixed 16:9 composite output", () => {
    const { width, height } = broadcastCompositeCanvasSize()
    assert.equal(width, 1920)
    assert.equal(height, 1080)
  })

  it("letterboxes portrait capture in landscape canvas", () => {
    const box = screenContentLetterboxRect({
      canvasWidth: 1920,
      canvasHeight: 1080,
      sourceWidth: 400,
      sourceHeight: 900,
    })
    assert.equal(box.width, 480)
    assert.equal(box.height, 1080)
    assert.equal(box.x, 720)
    assert.equal(box.y, 0)
  })

  it("defaults PiP to bottom-right", () => {
    const { width, height } = screenOverlayPipSize({
      canvasWidth: 1280,
      cameraWidth: 640,
      cameraHeight: 360,
    })
    const pos = screenOverlayPipRect({
      canvasWidth: 1280,
      canvasHeight: 720,
      pipWidth: width,
      pipHeight: height,
      position: "bottom-right",
    })
    assert.ok(pos.x + width < 1280)
    assert.ok(pos.y + height < 720)
  })

  it("places corners inside margins", () => {
    const pipW = 200
    const pipH = 112
    const canvasW = 1000
    const canvasH = 600
    for (const position of [
      "top-left",
      "top-right",
      "bottom-left",
      "bottom-right",
    ] as const) {
      const { x, y } = screenOverlayPipRect({
        canvasWidth: canvasW,
        canvasHeight: canvasH,
        pipWidth: pipW,
        pipHeight: pipH,
        position,
      })
      assert.ok(x >= 0)
      assert.ok(y >= 0)
      assert.ok(x + pipW <= canvasW)
      assert.ok(y + pipH <= canvasH)
    }
  })
})
