import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { describe, it } from "node:test"

const root = process.cwd()

describe("WP-000D.2 isolation contracts", () => {
  it("documents branch neutralization script", () => {
    const script = fs.readFileSync(
      path.join(root, "supabase/staging/scripts/apply-web-modernization-vercel-neutralize-integrations.sh"),
      "utf8"
    )
    assert.match(script, /TRADETRAXS_STAGING_NEUTRALIZED/)
    assert.match(script, /--git-branch "\$BRANCH"/)
    assert.match(script, /STRIPE_SECRET_KEY/)
    assert.match(script, /OPENAI_API_KEY/)
  })

  it("routes use staging integration guard helper", () => {
    const guard = fs.readFileSync(
      path.join(root, "lib/env/guardStagingRoute.ts"),
      "utf8"
    )
    assert.match(guard, /stagingExternalIntegrationsDisabled/)
    const stripeWebhook = fs.readFileSync(
      path.join(root, "app/api/stripe/webhook/route.ts"),
      "utf8"
    )
    assert.match(stripeWebhook, /guardStagingExternalRoute/)
  })

  it("service role is not referenced in browser supabase client", () => {
    const client = fs.readFileSync(path.join(root, "lib/supabaseClient.ts"), "utf8")
    assert.doesNotMatch(client, /SERVICE_ROLE/)
    assert.doesNotMatch(client, /service_role/)
  })

  it("staging integration env blocks reads centrally", () => {
    const mod = fs.readFileSync(
      path.join(root, "lib/env/stagingIntegrationEnv.ts"),
      "utf8"
    )
    assert.match(mod, /readStagingSafeIntegrationEnv/)
    assert.match(mod, /STRIPE_SECRET_KEY/)
    assert.match(mod, /INTEGRATION_CREDENTIALS_ENCRYPTION_KEY/)
  })
})