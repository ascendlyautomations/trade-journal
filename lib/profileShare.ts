type ProfileShareInput = {
  id?: string | null
  username?: string | null
  name?: string | null
}

export function buildPublicProfileUrl(
  profile: ProfileShareInput,
  origin = typeof window !== "undefined" ? window.location.origin : ""
): string {
  const username = String(profile.username ?? "").trim()
  const path = username
    ? `/profile/${encodeURIComponent(username)}`
    : `/profile/${encodeURIComponent(String(profile.id ?? ""))}`
  return `${origin}${path}`
}

export type ProfileShareResult = "shared" | "copied" | "cancelled" | "failed"

export async function sharePublicProfile(
  profile: ProfileShareInput,
  handlers?: {
    onCopied?: () => void
    onShared?: () => void
  }
): Promise<ProfileShareResult> {
  if (typeof window === "undefined") return "failed"
  const url = buildPublicProfileUrl(profile)
  const title = profile.name || profile.username || "TradeTraxs profile"

  try {
    if (typeof navigator.share === "function") {
      await navigator.share({ title, url })
      handlers?.onShared?.()
      return "shared"
    }
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return "cancelled"
    }
  }

  try {
    await navigator.clipboard.writeText(url)
    handlers?.onCopied?.()
    return "copied"
  } catch {
    return "failed"
  }
}