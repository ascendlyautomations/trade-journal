import { createClient } from "@supabase/supabase-js"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import type { Database } from "@/lib/database.types"
import { assertTradetraxsSupabaseProjectAllowed } from "@/lib/env/tradetraxsRuntimeIsolation.ts"

/** User-scoped Supabase client for RPCs that gate on auth.uid(). */
export async function createRouteSupabaseClient(req: Request) {
  assertTradetraxsSupabaseProjectAllowed(process.env.NEXT_PUBLIC_SUPABASE_URL)
  const authHeader = req.headers.get("authorization") || ""
  const bearer = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : ""

  if (bearer) {
    return createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: {
          headers: {
            Authorization: `Bearer ${bearer}`,
          },
        },
      }
    )
  }

  const cookieStore = await cookies()
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: (name) => cookieStore.get(name)?.value,
      },
    }
  )
}
