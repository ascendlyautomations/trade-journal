import assert from "node:assert/strict"
import test from "node:test"
import {
  formatGeneralVoicePresenceLabel,
  formatJoinVoiceOccupancySuffix,
} from "./formatGeneralVoicePresenceLabel.ts"

test("join voice occupancy suffix matches presence labels", () => {
  assert.equal(formatJoinVoiceOccupancySuffix(0), "No one in voice")
  assert.equal(formatJoinVoiceOccupancySuffix(2), "2 in voice")
  assert.equal(
    formatJoinVoiceOccupancySuffix(null),
    formatGeneralVoicePresenceLabel(null) ?? "No one in voice"
  )
})