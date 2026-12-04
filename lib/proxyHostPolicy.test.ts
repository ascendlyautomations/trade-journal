import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  PRODUCTION_CANONICAL_HOST,
  shouldPreserveRequestHostname,
  shouldRedirectToProductionCanonicalHost,
} from "./proxyHostPolicy.ts"
import { TRADETRAXS_STAGING_SUPABASE_PROJECT_REF } from "./env/tradetraxsRuntimeIsolation.ts"

const PREVIEW_HOST =
  "tradetraxs-git-web-modernization-ascendlyautomations-projects.vercel.app"

describe("proxyHostPolicy — preview hostname preservation", () => {
  it("redirects production apex to www on production runtime", () => {
    assert.equal(
      shouldRedirectToProductionCanonicalHost({
        host: "tradetraxs.com",
        vercelEnv: "production",
      }),
      true
    )
  })

  it("does not redirect when already on www", () => {
    assert.equal(
      shouldRedirectToProductionCanonicalHost({
        host: PRODUCTION_CANONICAL_HOST,
        vercelEnv: "production",
      }),
      false
    )
  })

  it("preserves Vercel preview deployment host (VERCEL_ENV=preview)", () => {
    assert.equal(
      shouldPreserveRequestHostname({
        host: PREVIEW_HOST,
        vercelEnv: "preview",
      }),
      true
    )
    assert.equal(
      shouldRedirectToProductionCanonicalHost({
        host: PREVIEW_HOST,
        vercelEnv: "preview",
      }),
      false
    )
  })

  it("preserves host when staging Supabase ref lock is set", () => {
    assert.equal(
      shouldPreserveRequestHostname({
        host: PREVIEW_HOST,
        vercelEnv: "production",
        stagingRuntimeRefLock: TRADETRAXS_STAGING_SUPABASE_PROJECT_REF,
      }),
      true
    )
  })

  it("still redirects production *.vercel.app URLs to www", () => {
    assert.equal(
      shouldRedirectToProductionCanonicalHost({
        host: "tradetraxs-ascendlyautomations-projects.vercel.app",
        vercelEnv: "production",
      }),
      true
    )
  })
})