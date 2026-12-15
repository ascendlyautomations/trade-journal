import type { SupabaseClient } from "@supabase/supabase-js"
import { logAdminAction, type AdminAuditAction } from "@/lib/adminAudit"

const FORBIDDEN_DETAIL_KEYS = new Set([
  "password",
  "access_token",
  "refresh_token",
  "credentials",
  "credentials_ciphertext",
  "stripe_secret",
  "client_secret",
])

function sanitizeAuditDetails(
  details: Record<string, unknown> | null | undefined
): Record<string, unknown> | null {
  if (!details) return null
  const out: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(details)) {
    if (FORBIDDEN_DETAIL_KEYS.has(key.toLowerCase())) continue
    out[key] = val
  }
  return Object.keys(out).length > 0 ? out : null
}

/** Service-role audit rows for BFF admin mutations (RLS bypass; caller must verify admin). */
export async function logAdminActionService(
  supabase: SupabaseClient,
  input: {
    adminUserId: string
    targetUserId: string | null
    action: AdminAuditAction
    targetType?: string | null
    targetId?: string | null
    details?: Record<string, unknown> | null
  }
) {
  const { data: adminRow } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", input.adminUserId)
    .maybeSingle()

  if (!adminRow?.user_id) {
    return { error: new Error("admin_audit_admin_not_found") }
  }

  return logAdminAction(supabase, {
    adminUserId: input.adminUserId,
    targetUserId: input.targetUserId ?? input.adminUserId,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    details: sanitizeAuditDetails(input.details),
  })
}