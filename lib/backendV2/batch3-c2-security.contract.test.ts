/**
 * C2-008 — Communication security contracts (migration + wiring source).
 * No DB connection; does not print secrets.
 */
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

const root = process.cwd()
const migrationsDir = path.join(root, "supabase/migrations")

function migrationFiles(): string[] {
  return fs
    .readdirSync(migrationsDir)
    .filter((name) => name.endsWith(".sql"))
    .sort()
}

function latestFunctionBody(
  functionName: string,
  options?: { exactArgs?: string }
): { file: string; body: string } {
  const needle = options?.exactArgs
    ? `function public.${functionName}${options.exactArgs}`
    : `function public.${functionName}`
  let found: { file: string; body: string } | null = null
  for (const file of migrationFiles()) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8")
    let searchFrom = 0
    while (searchFrom < sql.length) {
      const idx = sql.indexOf(needle, searchFrom)
      if (idx === -1) break
      const createIdx = sql.lastIndexOf("create or replace", idx)
      if (createIdx !== -1 && idx - createIdx < 80) {
        const slice = sql.slice(createIdx)
        const end = slice.search(/\n\$\$;/)
        if (end !== -1) found = { file, body: slice.slice(0, end) }
      }
      searchFrom = idx + needle.length
    }
  }
  assert.ok(found, `missing function public.${functionName}`)
  return found!
}

function readSrc(rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8")
}

describe("C2-008 RPC authorization (migration contracts)", () => {
  it("room bootstrap requires auth and denies non-members without public read", () => {
    const fn = latestFunctionBody("rpc_v1_room_bootstrap", {
      exactArgs: "(",
    })
    assert.match(fn.body, /auth\.uid\(\)/)
    assert.match(fn.body, /not_authenticated/)
    assert.match(fn.body, /room_access_denied/)
    assert.match(fn.body, /can_read_trade_room_messages/)
    const grants = fs.readFileSync(
      path.join(migrationsDir, fn.file),
      "utf8"
    )
    assert.match(grants, /revoke all on function public\.rpc_v1_room_bootstrap/)
    assert.match(grants, /grant execute on function public\.rpc_v1_room_bootstrap[\s\S]*to authenticated/)
  })

  it("messaging bootstrap requires auth and scopes to participant membership", () => {
    const fn = latestFunctionBody("rpc_v2_messaging_bootstrap")
    assert.match(fn.body, /not_authenticated/)
    assert.match(fn.body, /conversation_participants/)
    const grants = fs.readFileSync(path.join(migrationsDir, fn.file), "utf8")
    assert.match(grants, /revoke all on function public\.rpc_v2_messaging_bootstrap/)
    assert.match(
      grants,
      /grant execute on function public\.rpc_v2_messaging_bootstrap[\s\S]*to authenticated/
    )
  })

  it("activity bootstrap is security invoker (RLS-backed notifications)", () => {
    const fn = latestFunctionBody("rpc_v1_activity_bootstrap")
    assert.match(fn.body, /security invoker/i)
    assert.match(fn.body, /auth\.uid\(\)|guest_session_is_read_only/)
  })

  it("conversation thread bootstrap gates on participant", () => {
    const fn = latestFunctionBody("rpc_v1_conversation_thread_bootstrap")
    assert.match(fn.body, /is_conversation_participant|conversation_participants/)
    assert.match(fn.body, /auth\.uid\(\)/)
  })
})

describe("C2-008 Batch 3 wiring — client guards", () => {
  it("room message page repository checks membership before SELECT", () => {
    const src = readSrc("lib/backendV2/roomMessagesPageRepository.ts")
    assert.match(src, /assertActiveRoomMember/)
    assert.match(src, /room_access_denied/)
    assert.match(src, /left_at/)
  })

  it("home bootstrap member fetch does not run alongside RPC on success path", () => {
    const src = readSrc("lib/backendV2/tradeRoomsHomeMemberRooms.ts")
    assert.match(src, /fetchMemberRoomsForSidebar/)
    assert.match(src, /loadTradeRoomsHomeBootstrapForUser/)
    const community = readSrc("app/community/page.tsx")
    assert.doesNotMatch(
      community,
      /fetchMemberRoomsForSidebar\(/
    )
  })

  it("room access errors surface without silent legacy widening", () => {
    const src = readSrc("app/community/page.tsx")
    assert.match(src, /RoomMessagesAccessError/)
    assert.match(src, /You no longer have access/)
  })

  it("logout clears communication caches (session isolation handoff)", () => {
    const src = readSrc("lib/UserProfileProvider.tsx")
    assert.match(src, /clearActivityBootstrapCache/)
    assert.match(src, /clearTradeRoomsHomeBootstrapCache/)
    assert.match(src, /clearRoomCommunityCachesOnLogout/)
    assert.match(src, /clearRoomBootstrapCache/)
  })
})

describe("C2-008 LiveKit BFF — credential routes require session", () => {
  const routes = [
    "app/api/livekit/broadcast/obs/credentials/route.ts",
    "app/api/livekit/broadcast/token/route.ts",
    "app/api/livekit/token/route.ts",
  ]

  for (const rel of routes) {
    it(`${rel} calls getRouteUserAuth`, () => {
      const src = readSrc(rel)
      assert.match(src, /getRouteUserAuth/)
    })
  }
})

describe("C2-008 sensitive data — client persistence", () => {
  it("broadcast client modules avoid persisting OBS credentials in localStorage", () => {
    const dir = path.join(root, "lib/livekit/client")
    for (const name of fs.readdirSync(dir)) {
      if (!name.endsWith(".ts")) continue
      const src = fs.readFileSync(path.join(dir, name), "utf8")
      if (!/obs|broadcast|credential|stream_key/i.test(src)) continue
      assert.doesNotMatch(
        src,
        /localStorage\.setItem\([^)]*(stream|obs|credential)/i,
        `${name} must not persist stream/OBS credentials`
      )
    }
  })
})