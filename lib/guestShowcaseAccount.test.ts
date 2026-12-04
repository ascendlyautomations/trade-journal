import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { TRADETRAXS_STAGING_SUPABASE_PROJECT_REF } from "./env/tradetraxsRuntimeIsolation.ts"
import { resolveShowcaseAvatarUrl } from "./guestShowcaseAccount.ts"

function withEnv(
  patch: Record<string, string | undefined>,
  fn: () => void
): void {
  const prev: Record<string, string | undefined> = {}
  for (const [k, v] of Object.entries(patch)) {
    prev[k] = process.env[k]
    if (v === undefined) delete process.env[k]
    else process.env[k] = v
  }
  try {
    fn()
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
  }
}

describe("guestShowcaseAccount", () => {
  it("builds avatar URL from NEXT_PUBLIC_SUPABASE_URL without production host literal", () => {
    withEnv(
      {
        NEXT_PUBLIC_SUPABASE_URL: `https://${TRADETRAXS_STAGING_SUPABASE_PROJECT_REF}.supabase.co`,
        NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF:
          TRADETRAXS_STAGING_SUPABASE_PROJECT_REF,
      },
      () => {
        const url = resolveShowcaseAvatarUrl()
        assert.ok(url)
        assert.match(url!, new RegExp(TRADETRAXS_STAGING_SUPABASE_PROJECT_REF))
        assert.doesNotMatch(url!, /fobudrkniacatvilbofw/)
      }
    )
  })

  it("returns null when runtime ref lock mismatches Supabase URL", () => {
    withEnv(
      {
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF:
          TRADETRAXS_STAGING_SUPABASE_PROJECT_REF,
      },
      () => {
        assert.equal(resolveShowcaseAvatarUrl(), null)
      }
    )
  })
})