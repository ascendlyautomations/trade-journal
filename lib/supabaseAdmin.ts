import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "./database.types"
import { assertTradetraxsSupabaseProjectAllowed } from "./env/tradetraxsRuntimeIsolation.ts"

let adminClient: SupabaseClient<Database> | null | undefined

/** Service-role Supabase client for server-only public SEO queries. */
export function createSupabaseAdmin(): SupabaseClient<Database> | null {
  if (adminClient !== undefined) return adminClient

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  assertTradetraxsSupabaseProjectAllowed(url)
  if (!url || !key) {
    adminClient = null
    return null
  }

  adminClient = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return adminClient
}
