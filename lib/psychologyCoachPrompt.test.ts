import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"

const PSYCHOLOGY_COACH_SYSTEM_PROMPT = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "psychologyCoachPrompt.ts"),
  "utf8"
)

describe("PSYCHOLOGY_COACH_SYSTEM_PROMPT", () => {
  it("does not restrict follow-ups to facts payload only", () => {
    assert.ok(!PSYCHOLOGY_COACH_SYSTEM_PROMPT.includes("ONLY about the user's psychology"))
    assert.ok(PSYCHOLOGY_COACH_SYSTEM_PROMPT.includes("compute_trading_analytics"))
    assert.ok(PSYCHOLOGY_COACH_SYSTEM_PROMPT.includes("server bundle and tool output are authoritative"))
  })
})