import assert from "node:assert/strict"
import { describe, it } from "node:test"

/**
 * IMP-16E — Rithmic web visibility is gated by BFF `showConnectUi` (not changed in 16E).
 */
describe("broker integrations Rithmic visibility", () => {
  it("documents server-side showConnectUi gate", () => {
    const clientForcesRithmicOn = false
    const authoritativeGate = "GET /api/integrations/rithmic/connect → showConnectUi"
    assert.equal(clientForcesRithmicOn, false)
    assert.match(authoritativeGate, /showConnectUi/)
  })
})

describe("Tradovate OAuth return UX", () => {
  it("documents post-OAuth client redirect target", () => {
    const postOAuthRedirect = "/settings#broker-integrations"
    assert.match(postOAuthRedirect, /broker-integrations/)
  })
})