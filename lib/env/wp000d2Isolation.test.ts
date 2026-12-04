import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  assertTradetraxsSupabaseProjectAllowed,
  extractSupabaseProjectRef,
  TradetraxsSupabaseIsolationError,
  TRADETRAXS_PRODUCTION_SUPABASE_PROJECT_REF,
  TRADETRAXS_STAGING_SUPABASE_PROJECT_REF,
} from "./tradetraxsRuntimeIsolation.ts"
import {
  readStagingSafeIntegrationEnv,
  isIntegrationEnvName,
  TRADETRAXS_STAGING_NEUTRALIZED,
} from "./stagingIntegrationEnv.ts"
import {
  stagingExternalIntegrationsDisabled,
  stagingExternalIntegrationBlockedResponse,
} from "./stagingExternalIntegrations.ts"
import { guardStagingExternalRoute } from "./guardStagingRoute.ts"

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

describe("WP-000D.2 staging isolation", () => {
  it("extracts staging project ref from URL", () => {
    assert.equal(
      extractSupabaseProjectRef(
        `https://${TRADETRAXS_STAGING_SUPABASE_PROJECT_REF}.supabase.co`
      ),
      TRADETRAXS_STAGING_SUPABASE_PROJECT_REF
    )
  })

  it("blocks production Supabase when TRADETRAXS_BLOCK_PRODUCTION_SUPABASE=1", () => {
    withEnv(
      {
        NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF: undefined,
        TRADETRAXS_BLOCK_PRODUCTION_SUPABASE: "1",
      },
      () => {
        assert.throws(
          () =>
            assertTradetraxsSupabaseProjectAllowed(
              `https://${TRADETRAXS_PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`
            ),
          TradetraxsSupabaseIsolationError
        )
      }
    )
  })

  it("requires configured staging ref when set", () => {
    withEnv(
      {
        NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF:
          TRADETRAXS_STAGING_SUPABASE_PROJECT_REF,
        TRADETRAXS_BLOCK_PRODUCTION_SUPABASE: undefined,
      },
      () => {
        assert.throws(
          () =>
            assertTradetraxsSupabaseProjectAllowed(
              `https://${TRADETRAXS_PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`
            ),
          TradetraxsSupabaseIsolationError
        )
        assert.doesNotThrow(() =>
          assertTradetraxsSupabaseProjectAllowed(
            `https://${TRADETRAXS_STAGING_SUPABASE_PROJECT_REF}.supabase.co`
          )
        )
      }
    )
  })

  it("preserves production behavior when staging flags unset", () => {
    withEnv(
      {
        TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS: undefined,
        STRIPE_SECRET_KEY: "sk_test_example",
      },
      () => {
        assert.equal(stagingExternalIntegrationsDisabled(), false)
        assert.equal(readStagingSafeIntegrationEnv("STRIPE_SECRET_KEY"), "sk_test_example")
        assert.equal(guardStagingExternalRoute("stripe_checkout"), null)
      }
    )
  })

  it("strips inherited integration secrets when staging integrations disabled", () => {
    withEnv(
      {
        TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS: "disabled",
        STRIPE_SECRET_KEY: "sk_live_inherited",
        OPENAI_API_KEY: "sk-proj-inherited",
        CRON_SECRET: "prod-cron",
        LIVEKIT_OUTBOX_WEBHOOK_SECRET: "secret",
        NEXT_PUBLIC_SENTRY_DSN: "https://sentry.example/1",
      },
      () => {
        assert.equal(readStagingSafeIntegrationEnv("STRIPE_SECRET_KEY"), undefined)
        assert.equal(readStagingSafeIntegrationEnv("OPENAI_API_KEY"), undefined)
        assert.equal(readStagingSafeIntegrationEnv("CRON_SECRET"), undefined)
        assert.equal(readStagingSafeIntegrationEnv("NEXT_PUBLIC_SENTRY_DSN"), undefined)
        const blocked = guardStagingExternalRoute("stripe_webhook")
        assert.ok(blocked)
        assert.equal(blocked!.status, 503)
        const body = stagingExternalIntegrationBlockedResponse("test")
        assert.equal(body.status, 503)
      }
    )
  })

  it("treats neutralized placeholder as absent even when disable flag unset", () => {
    withEnv(
      {
        TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS: undefined,
        STRIPE_SECRET_KEY: TRADETRAXS_STAGING_NEUTRALIZED,
      },
      () => {
        assert.equal(readStagingSafeIntegrationEnv("STRIPE_SECRET_KEY"), undefined)
      }
    )
  })

  it("recognizes integration env names for neutralization", () => {
    assert.equal(isIntegrationEnvName("STRIPE_SECRET_KEY"), true)
    assert.equal(isIntegrationEnvName("NEXT_PUBLIC_SUPABASE_URL"), false)
    assert.equal(TRADETRAXS_STAGING_NEUTRALIZED.length > 0, true)
  })

  it("allows non-integration env when staging disabled flag set", () => {
    withEnv(
      {
        TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS: "disabled",
        NEXT_PUBLIC_SUPABASE_URL: `https://${TRADETRAXS_STAGING_SUPABASE_PROJECT_REF}.supabase.co`,
      },
      () => {
        assert.equal(
          readStagingSafeIntegrationEnv("NEXT_PUBLIC_SUPABASE_URL")?.includes(
            TRADETRAXS_STAGING_SUPABASE_PROJECT_REF
          ),
          true
        )
      }
    )
  })

  it("cron authorization fails without CRON_SECRET when integrations disabled", () => {
    withEnv(
      {
        TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS: "disabled",
        CRON_SECRET: "would-be-inherited",
      },
      () => {
        const secret = readStagingSafeIntegrationEnv("CRON_SECRET")
        assert.equal(secret, undefined)
        const auth = `Bearer ${secret ?? ""}`
        assert.notEqual(auth, "Bearer would-be-inherited")
      }
    )
  })
})