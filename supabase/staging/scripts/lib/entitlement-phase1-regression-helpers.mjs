#!/usr/bin/env node
/**
 * Shared helpers for entitlement Phase 1 security regression runs.
 */

export const STAGING_REF = "vasclfbyzwlhngbiwiaq"

export function assertStagingUrl(url) {
  if (!url?.includes(STAGING_REF)) {
    throw new Error(`Refusing non-staging Supabase URL (expected ref ${STAGING_REF})`)
  }
}

export async function rpc(supabaseUrl, anonKey, jwt, fn, args = {}) {
  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: jwt ? `Bearer ${jwt}` : "",
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(args),
  })
  const body = await res.text()
  let json = null
  try {
    json = body ? JSON.parse(body) : null
  } catch {
    json = body
  }
  return { status: res.status, body: json, raw: body }
}

export function testResult(id, category, expected, actual, pass, detail = null) {
  return {
    id,
    category,
    expected,
    actual,
    status: pass ? "pass" : "fail",
    detail,
  }
}

export function skipResult(id, category, reason) {
  return {
    id,
    category,
    expected: null,
    actual: null,
    status: "not_executed",
    detail: reason,
  }
}

export function summarize(results) {
  const counts = { pass: 0, fail: 0, not_executed: 0 }
  for (const r of results) counts[r.status] = (counts[r.status] ?? 0) + 1
  return counts
}