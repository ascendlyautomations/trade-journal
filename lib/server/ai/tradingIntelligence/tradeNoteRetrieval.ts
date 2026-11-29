import type { TradingIntelligenceBundle } from "@/lib/server/ai/tradingIntelligence/types"

const NOTE_INTENT =
  /\b(notes?|journal|wrote|written|observ|reasoning|reason|pattern|theme|revenge|fomo|tilt|discipline|mindset|recurring|what did i say|what have i said|lessons?)\b/i

const STOP = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "your",
  "have",
  "what",
  "when",
  "does",
  "about",
  "trade",
  "trades",
])

export function shouldIncludeTradeNotesModule(
  userQuestion: string,
  priorUserText: string
): boolean {
  const blob = `${priorUserText}\n${userQuestion}`
  return NOTE_INTENT.test(blob)
}

function termsFromQuestion(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP.has(w))
    .slice(0, 12)
}

function clipNote(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim()
  if (t.length <= max) return t
  return `${t.slice(0, max - 1)}…`
}

export function formatRelevantTradeNotes(
  bundle: TradingIntelligenceBundle,
  options: {
    userQuestion: string
    priorUserText?: string
    anchorTradeId?: string | null
    limit?: number
  }
): string {
  const limit = options.limit ?? 14
  const terms = termsFromQuestion(
    `${options.priorUserText ?? ""} ${options.userQuestion}`
  )

  type Scored = { score: number; block: string }
  const scored: Scored[] = []

  for (const t of bundle.rawTrades) {
    const psych = String(t.psychology_notes ?? "").trim()
    const pub = String(t.public_description ?? "").trim()
    const notes = String(t.notes ?? "").trim()
  if (!psych && !pub && !notes) continue

    const corpus = `${psych} ${pub} ${notes}`.toLowerCase()
    let score = 0
    for (const term of terms) {
      if (corpus.includes(term)) score += 2
    }
    if (
      options.anchorTradeId &&
      String(t.id ?? "") === options.anchorTradeId
    ) {
      score += 5
    }
    if (score === 0 && terms.length > 0) continue
    if (score === 0 && terms.length === 0) score = 1

    const id = String(t.id ?? "")
    const ticker = String(t.ticker ?? "")
    const strategy = String(t.strategy ?? "")
    const lines = [
      `Trade ${id}${ticker ? ` (${ticker})` : ""}${strategy ? ` strategy="${strategy}"` : ""}:`,
    ]
    if (psych) lines.push(`  psychology_notes: ${clipNote(psych, 280)}`)
    if (pub) lines.push(`  public_description: ${clipNote(pub, 280)}`)
    if (notes) lines.push(`  notes: ${clipNote(notes, 280)}`)
    scored.push({ score, block: lines.join("\n") })
  }

  scored.sort((a, b) => b.score - a.score)
  const rows = scored.slice(0, limit).map((s) => s.block)

  if (rows.length === 0) {
    return "TRADE NOTES: No journal notes matched this question in scope."
  }

  return [
    "TRADE NOTES (relevance-ranked excerpts; statistics remain in dashboard sections):",
    ...rows,
  ].join("\n")
}