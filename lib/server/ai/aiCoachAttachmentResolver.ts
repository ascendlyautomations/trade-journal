import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import type { AiMessageAttachment } from "@/lib/server/ai/aiConversationTypes"
import { signedUrlsForAttachments } from "@/lib/server/ai/aiAttachmentStorage"
import { buildAuthoritativeTradeContext } from "@/lib/server/ai/aiTradeContextBuilder"
import { buildAuthoritativeTradeAnalysisPrompt } from "@/lib/server/ai/buildTradeAnalysisUserPrompt"
import { publicImageUrlFromStoragePath } from "@/lib/server/ai/aiOpenAiTurn"
import { parseAttachments } from "@/lib/server/ai/aiMessageAttachments"

type Db = SupabaseClient<Database>

export type AuthoritativeTradeContextResult = Awaited<
  ReturnType<typeof buildAuthoritativeTradeContext>
>

export function tradeIdsFromAttachments(
  attachments: AiMessageAttachment[]
): string[] {
  const ids: string[] = []
  for (const item of attachments) {
    if (item.kind !== "trade") continue
    const id = item.tradeId?.trim()
    if (id) ids.push(id)
  }
  return ids
}

export async function getAuthoritativeTradeContextCached(
  cache: Map<string, AuthoritativeTradeContextResult | null>,
  db: Db,
  userId: string,
  tradeId: string
): Promise<AuthoritativeTradeContextResult | null> {
  const key = tradeId.trim()
  if (!key) return null
  if (cache.has(key)) return cache.get(key) ?? null
  const context = await buildAuthoritativeTradeContext(db, userId, key)
  cache.set(key, context)
  return context
}

export async function warmAuthoritativeTradeContextCache(
  db: Db,
  userId: string,
  tradeIds: readonly string[],
  cache: Map<string, AuthoritativeTradeContextResult | null> = new Map()
): Promise<Map<string, AuthoritativeTradeContextResult | null>> {
  const unique = [...new Set(tradeIds.map((id) => id.trim()).filter(Boolean))]
  for (const tradeId of unique) {
    await getAuthoritativeTradeContextCached(cache, db, userId, tradeId)
  }
  return cache
}

export async function buildAttachedTradesPromptSection(
  db: Db,
  userId: string,
  tradeIds: string[],
  contextCache?: Map<string, AuthoritativeTradeContextResult | null>
): Promise<string> {
  if (tradeIds.length === 0) return ""
  const cache = contextCache ?? new Map<string, AuthoritativeTradeContextResult | null>()
  const blocks: string[] = []
  for (const tradeId of tradeIds) {
    const context = await getAuthoritativeTradeContextCached(
      cache,
      db,
      userId,
      tradeId
    )
    if (!context) {
      blocks.push(
        `ATTACHED TRADE ${tradeId}: (not found or not owned by this user — do not invent data).`
      )
      continue
    }
    const label =
      typeof context.tradeForPrompt.ticker === "string"
        ? context.tradeForPrompt.ticker
        : tradeId
    const body = buildAuthoritativeTradeAnalysisPrompt(context, {
      hasScreenshot: Boolean(context.imagePath),
    })
    blocks.push(
      `ATTACHED TRADE — ${label} (${tradeId})\n${body}\n(Use the paired screenshot only when supplied for this attached trade.)`
    )
  }
  return blocks.join("\n\n")
}

/**
 * Image URLs for OpenAI: uploaded coach images + screenshots for explicitly attached trades only.
 */
export async function resolveOpenAiImageUrls(
  db: Db,
  userId: string,
  attachments: AiMessageAttachment[],
  contextCache?: Map<string, AuthoritativeTradeContextResult | null>
): Promise<string[]> {
  const urls: string[] = []
  const fileLike = attachments.filter(
    (a) => a.kind === "uploaded_image" || a.kind === "screenshot"
  )
  urls.push(...(await signedUrlsForAttachments(db, fileLike)))

  const cache = contextCache ?? new Map<string, AuthoritativeTradeContextResult | null>()
  for (const item of attachments) {
    if (item.kind === "trade" && item.tradeId) {
      const context = await getAuthoritativeTradeContextCached(
        cache,
        db,
        userId,
        item.tradeId
      )
      if (!context?.imagePath) continue
      const url = publicImageUrlFromStoragePath(context.imagePath)
      if (url?.startsWith("http") && !urls.includes(url)) urls.push(url)
      continue
    }
    if (item.kind === "screenshot" && item.storagePath) {
      const url = publicImageUrlFromStoragePath(item.storagePath)
      if (url?.startsWith("http") && !urls.includes(url)) urls.push(url)
    }
  }
  return urls
}

export async function enrichPriorUserTurnContent(
  db: Db,
  userId: string,
  content: string,
  attachments: AiMessageAttachment[],
  contextCache?: Map<string, AuthoritativeTradeContextResult | null>
): Promise<string> {
  const tradeIds = tradeIdsFromAttachments(attachments)
  if (tradeIds.length === 0) return content
  const block = await buildAttachedTradesPromptSection(
    db,
    userId,
    tradeIds,
    contextCache
  )
  if (!block.trim()) return content
  return `${content}\n\n${block}`
}

type WireCoachMessage = {
  role?: string
  content?: string
  attachments?: unknown
}

export async function buildEnrichedCoachPriorMessages(
  db: Db,
  userId: string,
  messages: readonly WireCoachMessage[],
  contextCache?: Map<string, AuthoritativeTradeContextResult | null>
): Promise<
  Array<{ role: "user" | "assistant"; content: string; imageUrls: string[] }>
> {
  const allTradeIds = messages.flatMap((m) =>
    m.role === "user" ? tradeIdsFromAttachments(parseAttachments(m.attachments)) : []
  )
  const cache =
    contextCache ??
    (allTradeIds.length > 0
      ? await warmAuthoritativeTradeContextCache(db, userId, allTradeIds)
      : new Map())

  return Promise.all(
    messages
      .filter(
        (m): m is WireCoachMessage & { role: string; content: string } =>
          !!m &&
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string" &&
          m.content.trim().length > 0
      )
      .map(async (m) => {
        const attachments = parseAttachments(m.attachments)
        const urls =
          m.role === "user"
            ? await resolveOpenAiImageUrls(db, userId, attachments, cache)
            : []
        const content =
          m.role === "user"
            ? await enrichPriorUserTurnContent(
                db,
                userId,
                m.content.trim(),
                attachments,
                cache
              )
            : m.content.trim()
        return {
          role: m.role as "user" | "assistant",
          content,
          imageUrls: urls,
        }
      })
  )
}

export async function enrichCoachPriorMessagesFromWire(
  db: Db,
  userId: string,
  splitPrior: Array<{ role: "user" | "assistant"; content: string }>,
  wireMessages: readonly WireCoachMessage[],
  contextCache?: Map<string, AuthoritativeTradeContextResult | null>
): Promise<
  Array<{ role: "user" | "assistant"; content: string; imageUrls: string[] }>
> {
  const wireUsers = wireMessages.filter(
    (m) => m.role === "user" && typeof m.content === "string"
  )
  let userIdx = 0
  return Promise.all(
    splitPrior.map(async (turn) => {
      if (turn.role !== "user") {
        return { role: turn.role, content: turn.content, imageUrls: [] }
      }
      const wire = wireUsers[userIdx]
      userIdx += 1
      const attachments = parseAttachments(wire?.attachments)
      const urls = await resolveOpenAiImageUrls(
        db,
        userId,
        attachments,
        contextCache
      )
      const content = await enrichPriorUserTurnContent(
        db,
        userId,
        turn.content,
        attachments,
        contextCache
      )
      return { role: "user", content, imageUrls: urls }
    })
  )
}

export function coalesceEnrichedCoachPriorMessages(
  messages: Array<{
    role: "user" | "assistant"
    content: string
    imageUrls: string[]
  }>
): Array<{ role: "user" | "assistant"; content: string; imageUrls: string[] }> {
  const out: Array<{
    role: "user" | "assistant"
    content: string
    imageUrls: string[]
  }> = []
  for (const message of messages) {
    const prev = out[out.length - 1]
    if (prev && prev.role === message.role) {
      prev.content = `${prev.content}\n\n${message.content}`.trim()
      for (const url of message.imageUrls) {
        if (!prev.imageUrls.includes(url)) prev.imageUrls.push(url)
      }
    } else {
      out.push({
        role: message.role,
        content: message.content.trim(),
        imageUrls: [...message.imageUrls],
      })
    }
  }
  return out
}