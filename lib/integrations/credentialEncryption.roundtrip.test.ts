import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  decryptIntegrationCredentials,
  encryptIntegrationCredentials,
} from "./credentialEncryption"

describe("credentialEncryption", () => {
  it("round-trips Tradovate payload and rejects tampered ciphertext", () => {
    const prev = process.env.INTEGRATION_CREDENTIALS_ENCRYPTION_KEY
    process.env.INTEGRATION_CREDENTIALS_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString(
      "base64url"
    )
  try {
    const ciphertext = encryptIntegrationCredentials({
      kind: "tradovate",
      access_token: "test-access",
      refresh_token: "test-refresh",
    })
    const decoded = decryptIntegrationCredentials(ciphertext)
    assert.equal(decoded.kind, "tradovate")
    if (decoded.kind === "tradovate") {
      assert.equal(decoded.access_token, "test-access")
      assert.equal(decoded.refresh_token, "test-refresh")
    }

    const parts = ciphertext.split(":")
    assert.equal(parts.length, 4)
    parts[2] = `${parts[2]}x`
    assert.throws(() => decryptIntegrationCredentials(parts.join(":")))
  } finally {
    if (prev === undefined) delete process.env.INTEGRATION_CREDENTIALS_ENCRYPTION_KEY
    else process.env.INTEGRATION_CREDENTIALS_ENCRYPTION_KEY = prev
  }
  })
})