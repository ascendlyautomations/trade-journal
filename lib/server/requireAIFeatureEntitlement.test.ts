import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  resolveEntitlementEnforcementMode,
  type EntitlementEnforcementMode,
} from "./monetizationConfig.ts"

type SettingsRow = {
  ios_paywall_enabled: boolean
  web_paywall_enabled: boolean
  entitlement_enforcement_enabled: boolean
  launch_access_mode: string
  launch_access_cutoff_at: string | null
}

function mockClientForSettings(
  outcome:
    | { kind: "row"; row: SettingsRow }
    | { kind: "missing" }
    | { kind: "error" }
) {
  return {
    from() {
      return {
        select() {
          return {
            eq() {
              return {
                async maybeSingle() {
                  if (outcome.kind === "error") {
                    return { data: null, error: { message: "boom" } }
                  }
                  if (outcome.kind === "missing") {
                    return { data: null, error: null }
                  }
                  return { data: outcome.row, error: null }
                },
              }
            },
          }
        },
      }
    },
  } as never
}

describe("resolveEntitlementEnforcementMode", () => {
  it("returns enforced when the global flag is true", async () => {
    const mode = await resolveEntitlementEnforcementMode(
      mockClientForSettings({
        kind: "row",
        row: {
          ios_paywall_enabled: false,
          web_paywall_enabled: false,
          entitlement_enforcement_enabled: true,
          launch_access_mode: "none",
          launch_access_cutoff_at: null,
        },
      })
    )
    assert.equal(mode, "enforced")
  })

  it("returns disabled when the global flag is false", async () => {
    const mode = await resolveEntitlementEnforcementMode(
      mockClientForSettings({
        kind: "row",
        row: {
          ios_paywall_enabled: false,
          web_paywall_enabled: false,
          entitlement_enforcement_enabled: false,
          launch_access_mode: "none",
          launch_access_cutoff_at: null,
        },
      })
    )
    assert.equal(mode, "disabled")
  })

  it("returns unavailable when settings cannot be read", async () => {
    const mode = await resolveEntitlementEnforcementMode(
      mockClientForSettings({ kind: "error" })
    )
    assert.equal(mode, "unavailable")
  })

  it("returns unavailable when the settings row is missing", async () => {
    const mode: EntitlementEnforcementMode =
      await resolveEntitlementEnforcementMode(
        mockClientForSettings({ kind: "missing" })
      )
    assert.equal(mode, "unavailable")
  })
})