/**
 * Coach reply layout pass — runs after em-dash normalization.
 * Idempotent: safe on already-normalized text and on re-display of stored messages.
 */

function formatDisplayNumber(raw: string): string {
  const n = Number.parseFloat(raw)
  if (!Number.isFinite(n)) return raw
  const rounded = Math.round(n * 100) / 100
  if (Number.isInteger(rounded)) return String(rounded)
  return rounded.toFixed(2).replace(/\.?0+$/, "")
}

/** Trim egregious float noise in coach prose only (not URLs, paths, or ids). */
function tidyCoachDisplayNumbers(text: string): string {
  let s = text
  s = s.replace(/(?<![\d$])(\d+\.\d{4,})(?=%)/g, (_m, digits: string) => formatDisplayNumber(digits))
  s = s.replace(/(?<!\$)\$(\d+\.\d{3,})\b/g, (_m, digits: string) => `$${formatDisplayNumber(digits)}`)
  s = s.replace(/(\d+\.\d{4,}):(\d+)/g, (_m, left: string, right: string) => {
    return `${formatDisplayNumber(left)}:${right}`
  })
  return s
}

function splitDenseCoachParagraphs(text: string): string {
  if (text.includes("\n\n")) return text
  const trimmed = text.trim()
  if (trimmed.length < 320) return text

  const parts = trimmed.split(/(?<=[.!?])\s+(?=[A-Z0-9*#])/)
  if (parts.length < 4) return text

  const chunks: string[] = []
  for (let i = 0; i < parts.length; i += 2) {
    chunks.push(parts.slice(i, i + 2).join(" "))
  }
  return chunks.join("\n\n")
}

/** Prepare AI coach prose for Markdown display (idempotent). */
export function prepareCoachMarkdownForDisplay(text: string): string {
  if (!text) return text

  let s = text.replace(/\r\n/g, "\n")

  s = s.replace(/\n{3,}/g, "\n\n")

  s = s.replace(/(^|\n)(#{1,6})([^\s#\n])/g, "$1$2 $3")

  s = s.replace(
    /(#{1,6}\s+)(\S+?)(For|One|The|When|If|In|On|At|Your|This|That)(?=\s)/g,
    "$1$2\n\n$3"
  )

  s = s.replace(/([^\n])\n(#{1,6} )/g, "$1\n\n$2")

  s = s.replace(/([.!?])\n(\s*[-*] )/g, "$1\n\n$2")
  s = s.replace(/([.!?])\n(\s*\d+\. )/g, "$1\n\n$2")

  s = s.replace(/(?<![\d$])\.([A-Z])/g, ". $1")
  s = s.replace(/(\d)Trades\b/g, "$1 Trades")
  s = s.replace(/(\w)(setup|strategy|session)\.([A-Z])/gi, "$1$2. $3")
  s = s.replace(/([a-z]),([A-Za-z])/g, "$1, $2")
  s = s.replace(/([!?])([A-Za-z])/g, "$1 $2")

  s = splitDenseCoachParagraphs(s)

  s = tidyCoachDisplayNumbers(s)

  return s.trimEnd()
}