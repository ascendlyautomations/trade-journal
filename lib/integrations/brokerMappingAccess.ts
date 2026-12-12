import type { SupabaseClient } from "@supabase/supabase-js"
import type { BrokerIntegrationProvider } from "@/lib/integrations/brokerIntegrationConnection"

/** Verify broker account mapping belongs to the user and connection. */
export async function isBrokerMappingOwnedByUser(
  supabase: SupabaseClient,
  params: {
    userId: string
    connectionId: string
    mappingId: string
    provider: BrokerIntegrationProvider
  }
): Promise<boolean> {
  const { data, error } = await supabase
    .from("broker_integration_accounts")
    .select("id")
    .eq("id", params.mappingId)
    .eq("user_id", params.userId)
    .eq("connection_id", params.connectionId)
    .eq("provider", params.provider)
    .maybeSingle()

  if (error || !data?.id) return false
  return true
}