import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "./database.types"
import { assertTradetraxsSupabaseProjectAllowed } from "./env/tradetraxsRuntimeIsolation.ts"
import { instrumentedSupabaseFetch } from "./supabaseHttpTelemetry.ts"

let serviceClient: SupabaseClient<Database> | null = null

/** Service-role Supabase client for server-side reads (never expose to the browser). */
export function getSupabaseServiceRole(): SupabaseClient<Database> {
  if (!serviceClient) {
    assertTradetraxsSupabaseProjectAllowed(process.env.NEXT_PUBLIC_SUPABASE_URL)
    serviceClient = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { fetch: instrumentedSupabaseFetch },
      }
    )
  }
  return serviceClient
}
