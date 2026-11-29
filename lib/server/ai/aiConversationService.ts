import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database, Json } from "@/lib/database.types"
import type {
  AiPersistTurnResult,
  AiPortfolioScope,
  AiTurnAssistantMessageInput,
  AiTurnUserMessageInput,
} from "@/lib/server/ai/aiConversationTypes"
import { AI_COACH_ATTACHMENTS_BUCKET } from "@/lib/server/ai/aiAttachmentStorage"
import { parseAttachments } from "@/lib/server/ai/aiMessageAttachments"
import { lockPortfolioScope } from "@/lib/server/ai/aiPortfolioScopeResolve"
import { enrichPortfolioScopeLabels } from "@/lib/server/ai/aiPortfolioScopeLabels"

type Db = SupabaseClient<Database>

const conversations = "ai_coach_conversations" as const
const messages = "ai_coach_messages" as const

export async function openTradeConversation(
  db: Db,
  userId: string,
  tradeId: string
): Promise<{ conversationId: string; error?: string }> {
  const existing = await loadTradeConversationId(db, userId, tradeId)
  if (existing) return { conversationId: existing }

  const { data: trade } = await db
    .from("trades")
    .select("ticker")
    .eq("id", tradeId)
    .eq("user_id", userId)
    .maybeSingle()

  if (!trade) {
    return { conversationId: "", error: "forbidden" }
  }

  const title = `${trade.ticker?.trim() || "Trade"} · Trade AI`

  const { data, error } = await db
    .from(conversations)
    .insert({
      user_id: userId,
      kind: "trade",
      trade_id: tradeId,
      title,
    })
    .select("id")
    .single()

  if (error) {
    if (error.code === "23505") {
      const retry = await loadTradeConversationId(db, userId, tradeId)
      if (retry) return { conversationId: retry }
    }
    return { conversationId: "", error: error.message }
  }

  return { conversationId: String(data.id) }
}

export async function createPsychologyConversation(
  db: Db,
  userId: string,
  input: {
    title: string
    scopeLabel: string
    scopeFingerprint: string
    factsHash: string
    scope?: Record<string, unknown>
    portfolioScope?: AiPortfolioScope
    factsSnapshot?: Record<string, unknown>
  }
): Promise<{ conversationId: string; error?: string }> {
  const portfolioScope = input.portfolioScope
    ? await enrichPortfolioScopeLabels(db, userId, input.portfolioScope)
    : undefined
  const scopePayload = {
    ...(input.scope ?? {}),
    label: input.scopeLabel,
    fingerprint: input.scopeFingerprint,
    factsHash: input.factsHash,
    ...(portfolioScope ? { portfolioScope } : {}),
    ...(input.factsSnapshot ? { factsSnapshot: input.factsSnapshot } : {}),
  }
  const { data, error } = await db
    .from(conversations)
    .insert({
      user_id: userId,
      kind: "psychology",
      title: input.title.trim() || "Psychology Coach",
      scope_label: input.scopeLabel,
      scope_fingerprint: input.scopeFingerprint,
      facts_hash: input.factsHash,
      scope: scopePayload as Json,
    })
    .select("id")
    .single()

  if (error) return { conversationId: "", error: error.message }
  return { conversationId: String(data.id) }
}

export async function createPortfolioConversation(
  db: Db,
  userId: string,
  title: string,
  scope: AiPortfolioScope
): Promise<{ conversationId: string; error?: string }> {
  const enriched = await enrichPortfolioScopeLabels(db, userId, scope)
  const scopeLabel =
    enriched.scopeLabel?.trim() ||
    (enriched.preset === "custom"
      ? `Custom · ${enriched.startDate ?? ""} – ${enriched.endDate ?? ""}`
      : (enriched.preset ?? "all_time").replace(/_/g, " "))

  const { data, error } = await db
    .from(conversations)
    .insert({
      user_id: userId,
      kind: "general_trade",
      title: title.trim() || "General Trade AI",
      scope_label: enriched.scopeDescription?.trim() || scopeLabel,
      scope: enriched as unknown as Json,
    })
    .select("id")
    .single()

  if (error) return { conversationId: "", error: error.message }
  return { conversationId: String(data.id) }
}

export async function appendAssistantMessageIdempotent(
  db: Db,
  userId: string,
  conversationId: string,
  assistant: AiTurnAssistantMessageInput
): Promise<{ inserted: boolean; error?: string }> {
  const { data: conv } = await db
    .from(conversations)
    .select("id")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .maybeSingle()

  if (!conv) {
    return { inserted: false, error: "conversation_not_found" }
  }

  const { data: existing } = await db
    .from(messages)
    .select("id")
    .eq("user_id", userId)
    .eq("client_message_id", assistant.id)
    .maybeSingle()

  if (existing) return { inserted: false }

  const createdAt = assistant.createdAt ?? new Date().toISOString()
  const { error } = await db.from(messages).insert({
    id: assistant.id,
    conversation_id: conversationId,
    user_id: userId,
    role: "assistant",
    content: assistant.content,
    display_content: assistant.content,
    prompt_key: assistant.promptKey ?? null,
    client_message_id: assistant.id,
    attachments: assistant.attachments ?? [],
    created_at: createdAt,
  })

  if (error && error.code !== "23505") {
    return { inserted: false, error: error.message }
  }

  const preview = assistant.content.trim().slice(0, 240)
  await db
    .from(conversations)
    .update({
      last_message_preview: preview,
      last_message_at: createdAt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversationId)
    .eq("user_id", userId)

  return { inserted: !error }
}

export async function appendTurnIdempotent(
  db: Db,
  userId: string,
  conversationId: string,
  user: AiTurnUserMessageInput,
  assistant: AiTurnAssistantMessageInput
): Promise<{ result: AiPersistTurnResult | null; error?: string }> {
  const { data: conv } = await db
    .from(conversations)
    .select("id")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .maybeSingle()

  if (!conv) {
    return { result: null, error: "conversation_not_found" }
  }

  const userContent = user.openaiContent?.trim() || user.displayContent.trim()
  const userCreatedAt = user.createdAt ?? new Date().toISOString()
  const assistantCreatedAt = assistant.createdAt ?? new Date().toISOString()

  let insertedUser = false
  let insertedAssistant = false

  const { data: existingUser } = await db
    .from(messages)
    .select("id")
    .eq("user_id", userId)
    .eq("client_message_id", user.id)
    .maybeSingle()

  if (!existingUser) {
    const { error: userErr } = await db.from(messages).insert({
      id: user.id,
      conversation_id: conversationId,
      user_id: userId,
      role: "user",
      content: userContent || " ",
      display_content: user.displayContent,
      openai_content: user.openaiContent ?? null,
      prompt_key: user.promptKey ?? null,
      client_message_id: user.id,
      attachments: user.attachments ?? [],
      created_at: userCreatedAt,
    })
    if (userErr && userErr.code !== "23505") {
      return { result: null, error: userErr.message }
    }
    insertedUser = !userErr
  }

  const { data: existingAssistant } = await db
    .from(messages)
    .select("id")
    .eq("user_id", userId)
    .eq("client_message_id", assistant.id)
    .maybeSingle()

  if (!existingAssistant) {
    const { error: assistantErr } = await db.from(messages).insert({
      id: assistant.id,
      conversation_id: conversationId,
      user_id: userId,
      role: "assistant",
      content: assistant.content,
      client_message_id: assistant.id,
      attachments: assistant.attachments ?? [],
      created_at: assistantCreatedAt,
    })
    if (assistantErr && assistantErr.code !== "23505") {
      return { result: null, error: assistantErr.message }
    }
    insertedAssistant = !assistantErr
  }

  const preview = assistant.content.trim().slice(0, 240)
  await db
    .from(conversations)
    .update({
      last_message_preview: preview,
      last_message_at: assistantCreatedAt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversationId)
    .eq("user_id", userId)

  return {
    result: {
      conversationId,
      userMessageId: user.id,
      assistantMessageId: assistant.id,
      insertedUser,
      insertedAssistant,
    },
  }
}

export async function loadConversationMessages(
  db: Db,
  userId: string,
  conversationId: string
) {
  const { data, error } = await db
    .from(messages)
    .select(
      "id, role, content, display_content, prompt_key, attachments, created_at"
    )
    .eq("conversation_id", conversationId)
    .eq("user_id", userId)
    .order("created_at", { ascending: true })

  if (error || !data) return []

  return data.map((row) => ({
    id: String(row.id),
    role: String(row.role),
    content: String(row.content),
    displayContent: row.display_content ?? null,
    promptKey: row.prompt_key ?? null,
    attachments: row.attachments,
    createdAt: String(row.created_at),
  }))
}

export async function loadTradeConversationId(
  db: Db,
  userId: string,
  tradeId: string
): Promise<string | null> {
  const { data } = await db
    .from(conversations)
    .select("id")
    .eq("user_id", userId)
    .eq("kind", "trade")
    .eq("trade_id", tradeId)
    .maybeSingle()
  return data?.id ? String(data.id) : null
}

export async function countConversationMessages(
  db: Db,
  userId: string,
  conversationId: string
): Promise<number> {
  const { count, error } = await db
    .from(messages)
    .select("id", { count: "exact", head: true })
    .eq("conversation_id", conversationId)
    .eq("user_id", userId)

  if (error) return 0
  return count ?? 0
}

/** Locks nested `portfolioScope` inside psychology conversation scope JSON. */
export async function lockPsychologyConversationPortfolioScope(
  db: Db,
  userId: string,
  conversationId: string,
  portfolioScope: AiPortfolioScope
): Promise<AiPortfolioScope> {
  const { data: existing } = await db
    .from(conversations)
    .select("scope")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .maybeSingle()

  const scopeObj =
    existing?.scope && typeof existing.scope === "object"
      ? ({ ...(existing.scope as Record<string, unknown>) } as Record<
          string,
          unknown
        >)
      : {}
  const currentNested = asNestedPortfolioScope(scopeObj.portfolioScope)
  if (currentNested?.scopeLocked) {
    return currentNested
  }

  let locked = lockPortfolioScope(portfolioScope)
  locked = await enrichPortfolioScopeLabels(db, userId, locked)
  const label = locked.scopeLabel?.trim() || "Analytics"

  const nextScope: Record<string, unknown> = {
    ...scopeObj,
    portfolioScope: locked,
    label: locked.scopeDescription?.trim() || scopeObj.label || label,
  }

  const { data: updated } = await db
    .from(conversations)
    .update({
      scope: nextScope as Json,
      scope_label: locked.scopeDescription?.trim() || String(scopeObj.label ?? label),
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversationId)
    .eq("user_id", userId)
    .select("scope")
    .maybeSingle()

  const saved = asNestedPortfolioScope(
    (updated?.scope as Record<string, unknown> | undefined)?.portfolioScope
  )
  return saved ?? locked
}

function asNestedPortfolioScope(raw: unknown): AiPortfolioScope | null {
  if (!raw || typeof raw !== "object") return null
  const o = raw as Record<string, unknown>
  if (typeof o.preset !== "string" && o.accountIds === undefined) return null
  return raw as AiPortfolioScope
}

export async function lockPortfolioConversationScope(
  db: Db,
  userId: string,
  conversationId: string,
  scope: AiPortfolioScope
): Promise<AiPortfolioScope> {
  const { data: existing } = await db
    .from(conversations)
    .select("scope")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .maybeSingle()

  const currentScope =
    existing?.scope && typeof existing.scope === "object"
      ? (existing.scope as AiPortfolioScope)
      : null
  if (currentScope?.scopeLocked) {
    return currentScope
  }

  let locked = lockPortfolioScope(scope)
  locked = await enrichPortfolioScopeLabels(db, userId, locked)
  const label = locked.scopeLabel?.trim() || "General Trade AI"

  const { data: updated } = await db
    .from(conversations)
    .update({
      scope: locked as Json,
      scope_label: locked.scopeDescription?.trim() || label,
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversationId)
    .eq("user_id", userId)
    .or("scope.is.null,scope->>scopeLocked.is.null,scope->>scopeLocked.neq.true")
    .select("scope")
    .maybeSingle()

  if (updated?.scope && typeof updated.scope === "object") {
    return updated.scope as AiPortfolioScope
  }

  const { data: reread } = await db
    .from(conversations)
    .select("scope")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .maybeSingle()

  const stored =
    reread?.scope && typeof reread.scope === "object"
      ? (reread.scope as AiPortfolioScope)
      : null
  return stored ?? locked
}

async function storagePathsReferencedElsewhere(
  db: Db,
  userId: string,
  paths: string[],
  excludeConversationId: string
): Promise<Set<string>> {
  if (paths.length === 0) return new Set()
  const { data } = await db
    .from(messages)
    .select("attachments")
    .eq("user_id", userId)
    .neq("conversation_id", excludeConversationId)

  const referenced = new Set<string>()
  for (const row of data ?? []) {
    for (const att of parseAttachments(row.attachments)) {
      const path = att.storagePath?.trim()
      if (path && paths.includes(path)) referenced.add(path)
    }
  }
  return referenced
}

function collectDeletableCoachAttachmentPaths(
  rows: Array<{ attachments: unknown }>,
  userId: string
): string[] {
  const paths = new Set<string>()
  for (const row of rows) {
    for (const att of parseAttachments(row.attachments)) {
      if (att.kind === "trade") continue
      if (att.kind === "screenshot" && att.tradeId) continue
      const path = att.storagePath?.trim()
      if (!path) continue
      if (!path.startsWith(`${userId}/`)) continue
      paths.add(path)
    }
  }
  return [...paths]
}

export async function deleteAICoachConversation(
  db: Db,
  userId: string,
  conversationId: string
): Promise<{ ok: boolean; error?: string; code?: string }> {
  const { data: conv, error: loadErr } = await db
    .from(conversations)
    .select("id")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .maybeSingle()

  if (loadErr) {
    return { ok: false, error: loadErr.message, code: "load_failed" }
  }
  if (!conv) {
    return { ok: false, error: "Conversation not found", code: "not_found" }
  }

  const { data: messageRows, error: msgErr } = await db
    .from(messages)
    .select("attachments")
    .eq("conversation_id", conversationId)
    .eq("user_id", userId)

  if (msgErr) {
    return { ok: false, error: msgErr.message, code: "load_failed" }
  }

  const storagePaths = collectDeletableCoachAttachmentPaths(
    messageRows ?? [],
    userId
  )
  const referencedElsewhere = await storagePathsReferencedElsewhere(
    db,
    userId,
    storagePaths,
    conversationId
  )
  const orphanPaths = storagePaths.filter((p) => !referencedElsewhere.has(p))
  if (orphanPaths.length > 0) {
    const { error: storageErr } = await db.storage
      .from(AI_COACH_ATTACHMENTS_BUCKET)
      .remove(orphanPaths)
    if (storageErr) {
      console.error("[ai] delete conversation attachment cleanup failed", {
        conversationId,
        userId,
        message: storageErr.message,
      })
    }
  }

  const { error: delErr } = await db
    .from(conversations)
    .delete()
    .eq("id", conversationId)
    .eq("user_id", userId)

  if (delErr) {
    return { ok: false, error: delErr.message, code: "delete_failed" }
  }

  return { ok: true }
}

export async function updateConversationTitle(
  db: Db,
  userId: string,
  conversationId: string,
  title: string
): Promise<{ ok: boolean; error?: string; code?: string }> {
  const trimmed = title.trim()
  if (!trimmed) {
    return { ok: false, error: "Title is required", code: "invalid_title" }
  }
  if (trimmed.length > 120) {
    return { ok: false, error: "Title is too long", code: "invalid_title" }
  }

  const { data, error } = await db
    .from(conversations)
    .update({ title: trimmed, updated_at: new Date().toISOString() })
    .eq("id", conversationId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle()

  if (error) {
    return { ok: false, error: error.message, code: "update_failed" }
  }
  if (!data) {
    return { ok: false, error: "Conversation not found", code: "not_found" }
  }
  return { ok: true }
}

export async function listConversationInbox(
  db: Db,
  userId: string,
  limit: number
) {
  const { data, error } = await db
    .from(conversations)
    .select(
      "id, kind, trade_id, title, scope, scope_label, last_message_preview, last_message_at, updated_at, created_at"
    )
    .eq("user_id", userId)
    .order("last_message_at", { ascending: false })
    .limit(limit)

  if (error) return { rows: [], error: error.message }
  return { rows: data ?? [], error: undefined }
}

export async function logAiUsage(
  db: Db,
  input: {
    userId: string
    conversationId?: string | null
    route: string
    model?: string | null
    promptTokens?: number | null
    completionTokens?: number | null
    totalTokens?: number | null
  }
): Promise<void> {
  await db.from("ai_usage_events").insert({
    user_id: input.userId,
    conversation_id: input.conversationId ?? null,
    route: input.route,
    model: input.model ?? null,
    prompt_tokens: input.promptTokens ?? null,
    completion_tokens: input.completionTokens ?? null,
    total_tokens: input.totalTokens ?? null,
  })
}

/** Persists billable coach tokens; logs internal OpenAI usage separately (no extra DB columns). */
export async function logAiUsageWithCoachTelemetry(
  db: Db,
  input: {
    userId: string
    conversationId?: string | null
    route: string
    model?: string | null
    promptTokens?: number | null
    completionTokens?: number | null
    totalTokens?: number | null
    rawPromptTokens?: number | null
    rawCompletionTokens?: number | null
    rawTotalTokens?: number | null
    toolCallsUsed?: number
  }
): Promise<void> {
  const rawTotal = input.rawTotalTokens ?? null
  const billableTotal = input.totalTokens ?? null
  if (
    rawTotal != null &&
    billableTotal != null &&
    rawTotal > billableTotal
  ) {
    console.info("[ai_usage] coach_telemetry", {
      route: input.route,
      userId: input.userId,
      conversationId: input.conversationId ?? null,
      billableTotal,
      rawTotal,
      toolCallsUsed: input.toolCallsUsed ?? 0,
    })
  }
  await logAiUsage(db, input)
}