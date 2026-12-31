import type { SupabaseClient } from "@supabase/supabase-js"
import { fetchAdminAffiliateApplicationCounts } from "@/lib/affiliateAdmin"

export type AdminNavCountKey =
  | "contentReportsOpen"
  | "supportUnviewed"
  | "feedbackUnviewed"
  | "bugReportsOpen"
  | "featureRequestsOpen"
  | "reviewsPending"
  | "csvSupportNew"
  | "affiliateApplicationsPending"
  | "payoutRequestsPending"

export type AdminNavCountState =
  | { kind: "loading" }
  | { kind: "ready"; value: number }
  | { kind: "unavailable"; message?: string }

export type AdminNavCountsMap = Record<AdminNavCountKey, AdminNavCountState>

function loadingCounts(): AdminNavCountsMap {
  return {
    contentReportsOpen: { kind: "loading" },
    supportUnviewed: { kind: "loading" },
    feedbackUnviewed: { kind: "loading" },
    bugReportsOpen: { kind: "loading" },
    featureRequestsOpen: { kind: "loading" },
    reviewsPending: { kind: "loading" },
    csvSupportNew: { kind: "loading" },
    affiliateApplicationsPending: { kind: "loading" },
    payoutRequestsPending: { kind: "loading" },
  }
}

async function headCount(
  supabase: SupabaseClient,
  run: () => PromiseLike<{ count: number | null; error: { message: string } | null }>
): Promise<AdminNavCountState> {
  try {
    const { count, error } = await run()
    if (error) {
      return { kind: "unavailable", message: error.message }
    }
    return { kind: "ready", value: count ?? 0 }
  } catch (e) {
    return {
      kind: "unavailable",
      message: e instanceof Error ? e.message : "Count failed",
    }
  }
}

/** Single fetch for sidebar + overview (RLS requires admin). */
export async function fetchAdminNavCounts(
  supabase: SupabaseClient
): Promise<AdminNavCountsMap> {
  const [
    contentReportsOpen,
    supportUnviewed,
    feedbackUnviewed,
    bugReportsOpen,
    featureRequestsOpen,
    reviewsPending,
    csvSupportNew,
    payoutRequestsPending,
    affiliateResult,
  ] = await Promise.all([
    headCount(supabase, async () =>
      supabase
        .from("content_reports")
        .select("*", { count: "exact", head: true })
        .in("status", ["open", "reviewing"])
    ),
    headCount(supabase, async () =>
      supabase
        .from("support_tickets")
        .select("*", { count: "exact", head: true })
        .eq("viewed", false)
    ),
    headCount(supabase, async () =>
      supabase
        .from("feedback_submissions")
        .select("*", { count: "exact", head: true })
        .eq("viewed", false)
    ),
    headCount(supabase, async () =>
      supabase
        .from("bug_reports")
        .select("*", { count: "exact", head: true })
        .eq("status", "open")
    ),
    headCount(supabase, async () =>
      supabase
        .from("feature_requests")
        .select("*", { count: "exact", head: true })
        .eq("status", "open")
    ),
    headCount(supabase, async () =>
      supabase
        .from("user_reviews")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending")
    ),
    headCount(supabase, async () =>
      supabase
        .from("csv_support_requests")
        .select("*", { count: "exact", head: true })
        .eq("status", "new")
    ),
    headCount(supabase, async () =>
      supabase
        .from("affiliate_payout_requests")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending")
    ),
    fetchAdminAffiliateApplicationCounts(supabase),
  ])

  let affiliateApplicationsPending: AdminNavCountState
  if (affiliateResult.error) {
    affiliateApplicationsPending = {
      kind: "unavailable",
      message: affiliateResult.error.message,
    }
  } else if (!affiliateResult.counts) {
    affiliateApplicationsPending = { kind: "ready", value: 0 }
  } else {
    affiliateApplicationsPending = {
      kind: "ready",
      value: affiliateResult.counts.pending,
    }
  }

  return {
    contentReportsOpen,
    supportUnviewed,
    feedbackUnviewed,
    bugReportsOpen,
    featureRequestsOpen,
    reviewsPending,
    csvSupportNew,
    affiliateApplicationsPending,
    payoutRequestsPending,
  }
}

export function createInitialAdminNavCounts(): AdminNavCountsMap {
  return loadingCounts()
}

const COUNT_KEYS = Object.keys(loadingCounts()) as AdminNavCountKey[]

export function unavailableAdminNavCounts(message?: string): AdminNavCountsMap {
  const state: AdminNavCountState = { kind: "unavailable", message }
  return Object.fromEntries(COUNT_KEYS.map((k) => [k, state])) as AdminNavCountsMap
}

/** Sidebar badge: show positive counts only; unavailable renders separately. */
export function adminNavBadgeDisplay(state: AdminNavCountState | undefined): {
  show: boolean
  text: string
  variant: "count" | "unavailable" | "loading"
} {
  if (!state || state.kind === "loading") {
    return { show: true, text: "…", variant: "loading" }
  }
  if (state.kind === "unavailable") {
    return { show: true, text: "—", variant: "unavailable" }
  }
  if (state.value <= 0) {
    return { show: false, text: "", variant: "count" }
  }
  return { show: true, text: String(state.value), variant: "count" }
}

export function adminNavCountNumeric(
  state: AdminNavCountState | undefined
): number | null {
  if (!state || state.kind !== "ready") return null
  return state.value
}