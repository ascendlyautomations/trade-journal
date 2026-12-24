import { describe, it } from "node:test"
import {
  ROOM_MESSAGE_REACTIONS_EMBED,
  ROOM_MESSAGE_REACTIONS_FKEY,
  ROOM_MESSAGE_SELECT_COMPACT,
  ROOM_MESSAGE_SELECT_SHAPE,
  buildRoomMessageSelectShape,
  privateMediaInsertFields,
} from "./roomMessageSelect.ts"
import assert from "node:assert/strict"

describe("roomMessageSelect (PGRST201 embed)", () => {
  it("uses explicit composite FK hint for reactions", () => {
    assert.equal(
      ROOM_MESSAGE_REACTIONS_EMBED,
      "room_message_reactions!room_message_reactions_message_room_fkey"
    )
    assert.match(
      ROOM_MESSAGE_SELECT_SHAPE,
      /room_message_reactions!room_message_reactions_message_room_fkey/
    )
    assert.match(
      ROOM_MESSAGE_SELECT_COMPACT,
      /room_message_reactions!room_message_reactions_message_room_fkey/
    )
  })

  it("does not use ambiguous bare room_message_reactions embed", () => {
    assert.doesNotMatch(ROOM_MESSAGE_SELECT_SHAPE, /\n  room_message_reactions \(/)
  })

  it("preserves trade FK disambiguation", () => {
    assert.match(ROOM_MESSAGE_SELECT_SHAPE, /trades!room_messages_trade_id_fkey/)
  })

  it("exports stable FKEY name for migrations", () => {
    assert.equal(
      ROOM_MESSAGE_REACTIONS_FKEY,
      "room_message_reactions_message_room_fkey"
    )
  })

  it("omits private media projection when Release B flag is off", () => {
    const shape = buildRoomMessageSelectShape({ includePrivateMedia: false })
    assert.doesNotMatch(shape, /private_media_bucket/)
    assert.doesNotMatch(shape, /private_media_path/)
  })

  it("includes private media projection when Release B flag is on", () => {
    const shape = buildRoomMessageSelectShape({ includePrivateMedia: true })
    assert.match(shape, /private_media_bucket/)
    assert.match(shape, /private_media_path/)
  })

  it("omits private media insert fields when Release B flag is off", () => {
    const prev = process.env.NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA
    process.env.NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA = ""
    try {
      assert.deepEqual(
        privateMediaInsertFields("room-attachments", "a/b.jpg"),
        {}
      )
    } finally {
      if (prev === undefined) {
        delete process.env.NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA
      } else {
        process.env.NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA = prev
      }
    }
  })
})
export {}
