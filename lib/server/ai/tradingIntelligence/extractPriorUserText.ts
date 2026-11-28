export function extractPriorUserTextFromWireMessages(
  messages: ReadonlyArray<{ role?: string; content?: string }>,
  currentUserContent?: string
): string {
  const userLines = messages
    .filter((m) => m?.role === "user")
    .map((m) => String(m.content ?? "").trim())
    .filter(Boolean)
  const current = currentUserContent?.trim()
  if (current && userLines.length && userLines[userLines.length - 1] === current) {
    userLines.pop()
  }
  return userLines.join("\n")
}