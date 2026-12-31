import { supabaseBearerHeaders } from "@/lib/supabaseBearerFetch"

export type AdminDeleteApiError = {
  message: string
  step?: string | null
  table?: string | null
  code?: string
}

/** Permanent user deletion via `/api/admin/users/[id]/delete` (server-enforced). */
export async function postAdminUserDelete(
  userId: string
): Promise<{ ok: true } | { ok: false; error: AdminDeleteApiError }> {
  const res = await fetch(`/api/admin/users/${userId}/delete`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(await supabaseBearerHeaders()),
    },
    body: JSON.stringify({ confirmation: "DELETE" }),
  })
  const data = (await res.json()) as {
    error?: string
    step?: string | null
    table?: string | null
    message?: string
    code?: string
  }
  if (!res.ok) {
    return {
      ok: false,
      error: {
        message: data.message ?? data.error ?? "Delete failed",
        step: data.step ?? null,
        table: data.table ?? null,
        code: data.code,
      },
    }
  }
  return { ok: true }
}