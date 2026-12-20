/** Parity with native `TradeAISuggestedPrompts` (conversation + analysis menu). */

export type AnalystSuggestedPrompt = {
  id: string
  title: string
  prompt: string
}

/** Shown in the trade AI conversation welcome state (iOS `conversationStarters` + risk/improvement). */
export const ANALYST_CONVERSATION_STARTERS: AnalystSuggestedPrompt[] = [
  {
    id: "mistakes",
    title: "What could I have done better?",
    prompt: "What could I have done better?",
  },
  {
    id: "execution",
    title: "How was my entry and exit?",
    prompt: "How was my entry and exit?",
  },
  {
    id: "risk",
    title: "Review my risk management",
    prompt: "Review my risk management",
  },
  {
    id: "plan",
    title: "Did I follow my trading rules?",
    prompt: "Did I follow my trading rules?",
  },
  {
    id: "emotional",
    title: "Analyze my trading psychology",
    prompt: "Analyze my trading psychology",
  },
  {
    id: "strategy",
    title: "How does this fit my strategy?",
    prompt: "How does this trade fit my overall strategy and setups?",
  },
  {
    id: "actions",
    title: "Give me 3 action items",
    prompt: "Give me 3 action items",
  },
]

export const ANALYST_INITIAL_ANALYSIS_PROMPT = "Analyze this trade."