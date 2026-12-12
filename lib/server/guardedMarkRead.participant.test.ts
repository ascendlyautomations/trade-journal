import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

describe("guardedMarkRead participant gates", () => {
  it("requires conversation_participants before conversation mark-read writes", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "lib/server/guardedMarkRead.ts"),
      "utf8"
    )
    const conversationFn = src.slice(
      src.indexOf("export async function markConversationReadForUser"),
      src.indexOf("export async function markRoomReadForUser")
    )
    assert.match(conversationFn, /conversation_participants/)
    assert.match(conversationFn, /if \(!participant\?\.user_id\) return/)
  })

  it("returns before room seen_by when room_members row is missing", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "lib/server/guardedMarkRead.ts"),
      "utf8"
    )
    const roomFn = src.slice(src.indexOf("export async function markRoomReadForUser"))
    const memberGuard = roomFn.indexOf("if (!member) return")
    const seenIdx = roomFn.indexOf("seen_by")
    assert.ok(memberGuard !== -1 && seenIdx !== -1 && memberGuard < seenIdx)
  })
})