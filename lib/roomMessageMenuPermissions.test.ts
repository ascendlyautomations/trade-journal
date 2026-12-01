import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { createRequire } from "node:module"

const require = createRequire(import.meta.url)
const { listRoomMessageMenuActions } = require("./roomMessageMenuPermissions.ts") as typeof import("./roomMessageMenuPermissions")

const ownerId = "owner-1"
const modId = "mod-2"
const memberId = "member-3"

describe("listRoomMessageMenuActions", () => {
  it("owner can pin and delete another member message", () => {
    const actions = listRoomMessageMenuActions(
      { id: "m1", user_id: memberId, pinned: false, type: "text" },
      { viewerUserId: ownerId, isRoomOwner: true, roomOwnerUserId: ownerId }
    )
    assert.deepEqual(actions, ["pin", "delete-everyone"])
  })

  it("member can delete own message only", () => {
    const actions = listRoomMessageMenuActions(
      { id: "m2", user_id: memberId, type: "text" },
      { viewerUserId: memberId, isRoomOwner: false, roomOwnerUserId: ownerId }
    )
    assert.deepEqual(actions, ["edit", "delete-everyone"])
  })

  it("member cannot act on others messages", () => {
    const actions = listRoomMessageMenuActions(
      { id: "m3", user_id: ownerId, type: "text" },
      { viewerUserId: memberId, isRoomOwner: false, roomOwnerUserId: ownerId }
    )
    assert.deepEqual(actions, [])
  })

  it("moderator can delete member message but not pin", () => {
    const actions = listRoomMessageMenuActions(
      { id: "m4", user_id: memberId, type: "text" },
      {
        viewerUserId: modId,
        isRoomOwner: false,
        isRoomModerator: true,
        roomOwnerUserId: ownerId,
      }
    )
    assert.deepEqual(actions, ["delete-everyone"])
  })
})