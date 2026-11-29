import { normalizeAICoachProseResponse } from "@/lib/normalizeAIGeneratedText"

export class CoachAnalyticsSynthesisError extends Error {
  readonly code = "analytics_synthesis_failed"

  constructor(message = "Could not produce a grounded coach reply from validated analytics.") {
    super(message)
    this.name = "CoachAnalyticsSynthesisError"
  }
}

/** After tool rounds: return grounded reply or fail — never fall back to ungrounded completion. */
export function resolveCoachReplyAfterAnalyticsTools(input: {
  toolCallsUsed: number
  modelReply: string | null | undefined
  transcriptReply: string | null
}): string {
  const normalizedModel = input.modelReply?.trim()
    ? normalizeAICoachProseResponse(input.modelReply) ?? input.modelReply.trim()
    : null
  if (normalizedModel) return normalizedModel

  if (input.toolCallsUsed > 0) {
    const preserved = input.transcriptReply?.trim()
      ? normalizeAICoachProseResponse(input.transcriptReply) ??
        input.transcriptReply.trim()
      : null
    if (preserved) return preserved
    throw new CoachAnalyticsSynthesisError()
  }

  throw new CoachAnalyticsSynthesisError(
    "Analytics tools did not complete; no grounded reply available."
  )
}