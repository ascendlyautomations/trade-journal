import {
  stagingExternalIntegrationBlockedResponse,
  stagingExternalIntegrationsDisabled,
} from "./stagingExternalIntegrations.ts"

/** Returns a 503 Response when staging integrations are disabled; otherwise null. */
export function guardStagingExternalRoute(integration: string): Response | null {
  if (!stagingExternalIntegrationsDisabled()) return null
  return stagingExternalIntegrationBlockedResponse(integration)
}