/**
 * Conversation-scoped generation guard — stale coach responses cannot attach to the wrong thread.
 */
export type AiCoachRequestGuard = {
  beginConversation: (conversationId: string | null) => number
  isCurrent: (conversationId: string | null, generation: number) => boolean
  activeConversationId: () => string | null
}

export function createAiCoachRequestGuard(): AiCoachRequestGuard {
  let generation = 0
  let activeConversationId: string | null = null

  return {
    beginConversation(conversationId: string | null) {
      activeConversationId = conversationId?.trim() || null
      generation += 1
      return generation
    },
    isCurrent(conversationId: string | null, gen: number) {
      const id = conversationId?.trim() || null
      return activeConversationId === id && generation === gen
    },
    activeConversationId() {
      return activeConversationId
    },
  }
}