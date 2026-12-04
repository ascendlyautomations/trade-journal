/**
 * WP-000D — block paid / production-connected integrations on staging preview runtimes.
 * Set `TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS=disabled` on Vercel `web-modernization` only.
 */

export function stagingExternalIntegrationsDisabled(): boolean {
  return (
    process.env.TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS?.trim() === "disabled"
  )
}

export function stagingExternalIntegrationBlockedResponse(
  integration: string
): Response {
  return Response.json(
    {
      error: "staging_integration_disabled",
      integration,
    },
    { status: 503 }
  )
}