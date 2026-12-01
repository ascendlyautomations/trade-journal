import { toUserFacingErrorMessage } from "@/lib/userFacingError"

export type AnalyzeTradeApiPayload = {
  reply?: string
  error?: string
  code?: string
}

export function analyzeTradeRequiresProUpgrade(
  res: Response,
  data: AnalyzeTradeApiPayload | null
) {
  const code = data?.code?.trim().toLowerCase() ?? ""
  return res.status === 403 && code === "pro_required"
}

export async function parseAnalyzeTradeResponse(res: Response): Promise<{
  ok: boolean
  data: AnalyzeTradeApiPayload | null
  rateLimited: boolean
}> {
  const rateLimited = res.status === 429

  if (rateLimited) {
    const retryAfter = res.headers.get("Retry-After")
    const seconds = retryAfter ? Number.parseInt(retryAfter, 10) : 60
    const waitLabel = Number.isFinite(seconds) && seconds > 0 ? `${seconds}s` : "a moment"
    return {
      ok: false,
      rateLimited: true,
      data: {
        error: `Slow down — try again in ${waitLabel}.`,
        code: "rate_limited",
      },
    }
  }

  const text = await res.text()

  if (!text.trim()) {
    return {
      ok: false,
      rateLimited: false,
      data: {
        error: res.ok
          ? "Analysis returned an empty response. Please try again."
          : "Analysis is temporarily unavailable. Please try again.",
      },
    }
  }

  try {
    return { ok: res.ok, rateLimited: false, data: JSON.parse(text) as AnalyzeTradeApiPayload }
  } catch {
    return {
      ok: false,
      rateLimited: false,
      data: {
        error: "Analysis returned an invalid response. Please try again.",
      },
    }
  }
}

export function analyzeTradeErrorMessage(
  data: AnalyzeTradeApiPayload | null,
  fallback: string
) {
  const candidate = data?.reply?.trim() || data?.error?.trim() || fallback
  return toUserFacingErrorMessage(candidate, fallback)
}