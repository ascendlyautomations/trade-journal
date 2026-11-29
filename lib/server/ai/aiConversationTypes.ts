export type AiConversationKind =
  | "trade"
  | "general_trade"
  | "psychology"
  /** @deprecated use `general_trade` */
  | "portfolio"

export type AiPortfolioScope = {
  accountIds?: string[] | "all"
  preset?: "all_time" | "last_7" | "last_30" | "last_90" | "custom"
  startDate?: string | null
  endDate?: string | null
  /** Dashboard account type filter (all, live, funded, sim, backtest, evaluation). */
  accountMode?: string | null
  showPublicOnly?: boolean
  /** When true, metrics dedupe copy-traded sibling rows (copy-trading account scopes). */
  dedupeCopyMetrics?: boolean
  scopeLabel?: string | null
  /** Compact secondary line (public-only, copy dedupe, etc.). */
  scopeDetailLabel?: string | null
  /** Full scope narrative for prompts (`primary` + optional detail). */
  scopeDescription?: string | null
  /** Mirrors iOS dashboard account filter persistence (`all`, account id, copy-trading). */
  accountFilterKey?: string | null
  /** Frozen account or copy-group label for locked threads. */
  accountFilterDisplayName?: string | null
  resolvedStartDate?: string | null
  resolvedEndDate?: string | null
  scopeLocked?: boolean
  lockedAt?: string | null
}

export type AiMessageAttachment = {
  kind: "screenshot" | "uploaded_image" | "trade"
  url?: string
  storagePath?: string | null
  tradeId?: string | null
}

export type AiTurnUserMessageInput = {
  id: string
  displayContent: string
  openaiContent?: string | null
  promptKey?: string | null
  attachments?: AiMessageAttachment[]
  createdAt?: string | null
}

export type AiTurnAssistantMessageInput = {
  id: string
  content: string
  promptKey?: string | null
  attachments?: AiMessageAttachment[]
  createdAt?: string | null
}

export type AiPersistTurnResult = {
  conversationId: string
  userMessageId: string
  assistantMessageId: string
  insertedUser: boolean
  insertedAssistant: boolean
}