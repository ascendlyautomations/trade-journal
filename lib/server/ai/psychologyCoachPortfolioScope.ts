import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import type { PsychologyCoachFactsPayload } from "@/lib/psychologyCoachPrompt"
import type { AiPortfolioScope } from "@/lib/server/ai/aiConversationTypes"
import {
  asPortfolioScope,
  extractPortfolioScopeFromConversation,
} from "@/lib/server/ai/tradingIntelligence/resolveScope"
import {
  psychologyPrefsToPortfolioScope,
} from "@/lib/psychology/psychologyPrefsToPortfolioScope"
import type { PsychologyAnalyticsScopePrefs } from "@/lib/psychology/psychologyAnalyticsScopePrefs"

type Db = SupabaseClient<Database>

function scopePrefsFromBody(raw: unknown): PsychologyAnalyticsScopePrefs | null {
  if (!raw || typeof raw !== "object") return null
  const o = raw as Record<string, unknown>
  if (typeof o.accountFilter !== "string" && typeof o.timeFilter !== "string") {
    return null
  }
  return {
    timeFilter: String(o.timeFilter ?? "30d"),
    accountFilter: String(o.accountFilter ?? "all"),
    accountTypeFilter: String(o.accountTypeFilter ?? "all"),
    showPublicOnly: o.showPublicOnly === true,
    customRangeStart:
      typeof o.customRangeStart === "string" ? o.customRangeStart : undefined,
    customRangeEnd:
      typeof o.customRangeEnd === "string" ? o.customRangeEnd : undefined,
    selectedDate: typeof o.selectedDate === "string" ? o.selectedDate : undefined,
  }
}

async function loadScopeFromPsychologyConversation(
  db: Db,
  userId: string,
  facts: PsychologyCoachFactsPayload
): Promise<AiPortfolioScope | null> {
  const factsHash = facts.factsHash?.trim()
  const fingerprint = facts.scope?.fingerprint?.trim()

  const base = db
    .from("ai_coach_conversations")
    .select("scope")
    .eq("user_id", userId)
    .eq("kind", "psychology")
    .order("updated_at", { ascending: false })
    .limit(1)

  if (factsHash) {
    const { data } = await base.eq("facts_hash", factsHash).maybeSingle()
    const scope = extractPortfolioScopeFromConversation(data?.scope)
    if (scope) return scope
  }

  if (fingerprint) {
    const { data } = await db
      .from("ai_coach_conversations")
      .select("scope")
      .eq("user_id", userId)
      .eq("kind", "psychology")
      .eq("scope_fingerprint", fingerprint)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle()
    const scope = extractPortfolioScopeFromConversation(data?.scope)
    if (scope) return scope
  }

  return null
}

/**
 * Resolves an authorized portfolio scope for Psychology Coach so dynamic analytics
 * always run on a server-built intelligence bundle when facts are present.
 */
export async function resolvePsychologyCoachPortfolioScope(
  db: Db,
  userId: string,
  input: {
    explicitScope: AiPortfolioScope | null
    conversationScope: AiPortfolioScope | null
    clientFacts?: PsychologyCoachFactsPayload
    scopePrefs?: unknown
    copyGroupAccountIds?: string[] | null
    copyTradingAllAccountIds?: string[] | null
  }
): Promise<AiPortfolioScope | null> {
  if (input.conversationScope?.scopeLocked) {
    return input.conversationScope
  }
  if (input.explicitScope) return input.explicitScope
  if (input.conversationScope) return input.conversationScope

  const prefs = scopePrefsFromBody(input.scopePrefs)
  if (prefs && input.clientFacts) {
    return psychologyPrefsToPortfolioScope(prefs, {
      scopeLabel: input.clientFacts.scope?.label,
      copyGroupAccountIds: input.copyGroupAccountIds ?? undefined,
      copyTradingAllAccountIds: input.copyTradingAllAccountIds ?? undefined,
    })
  }

  if (input.clientFacts) {
    const fromHistory = await loadScopeFromPsychologyConversation(
      db,
      userId,
      input.clientFacts
    )
    if (fromHistory) return fromHistory

    const nested = asPortfolioScope(
      (input.clientFacts as Record<string, unknown>).portfolioScope
    )
    if (nested) return nested
  }

  return null
}