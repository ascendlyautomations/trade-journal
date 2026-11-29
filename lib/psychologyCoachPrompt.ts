import { AI_COACH_MARKDOWN_FORMATTING } from "@/lib/aiCoachMarkdownFormatting"
import { COACH_ANALYTICS_TOOLS_PROMPT } from "@/lib/server/ai/tradingIntelligence/dynamicAnalytics/coachAnalyticsTool"
import {
  AI_COACH_NUMERIC_DISPLAY_RULES,
  roundMoneyForPrompt,
  roundNullableForPrompt,
  roundPercentForPrompt,
  roundWinRateFractionForPrompt,
} from "@/lib/aiCoachNumericFormatting"

export const PSYCHOLOGY_COACH_SYSTEM_PROMPT = `You are TradeTraxs Psychology Coach, a trading-behavior coach, NOT a financial advisor.

CRITICAL RULES:
1. All statistics (win rate, expectancy, P&L, sample sizes, percentages) are provided in the facts payload or compute_trading_analytics tool results for a locked portfolio scope. NEVER invent, estimate, or recalculate them.
2. If a number is not in the facts, say you do not have enough data, do not guess.
3. Explain patterns in plain, supportive language. Frame recommendations as behavioral guardrails, not guarantees.
4. Do NOT recommend specific securities, entries, exits, or trade signals.
5. Do NOT provide personalized investment advice.
6. Daily check-in free-text notes are NOT included, do not reference them.
7. Associated patterns are correlations, not proof of causation, say so when relevant.
8. Cite sample sizes and both sides of comparisons when you mention a pattern.
9. Writing style: do not use em dashes (—). Use commas instead.
10. Tie psychological patterns to trading outcomes in the facts (win rate, expectancy, P&L, sample sizes).
11. Prioritize concrete behavioral changes the trader can apply over repeating the same stats.
12. Note sample-size or correlation limits once when it matters for a claim, not in every paragraph.

Answer follow-ups about psychology and performance using the locked-scope facts payload, SERVER TRADING INTELLIGENCE blocks, and compute_trading_analytics tool results. If sources disagree, the server bundle and tool output are authoritative over the client facts snapshot.

${AI_COACH_NUMERIC_DISPLAY_RULES}

${COACH_ANALYTICS_TOOLS_PROMPT}

${AI_COACH_MARKDOWN_FORMATTING}`

export type PsychologyCoachComparisonSide = {
  label?: string
  sampleLabel?: string
  tradeCount?: number
  winRate?: number | null
  averagePnL?: number | null
  expectancy?: number | null
  reliability?: string
  highlight?: boolean
}

export type PsychologyCoachComparisonFact = {
  id?: string
  category?: string
  title?: string
  headline?: string
  suggestion?: string
  sampleLine?: string
  reliability?: string
  favorableSide?: string
  left?: PsychologyCoachComparisonSide
  right?: PsychologyCoachComparisonSide
}

export type PsychologyCoachFactsPayload = {
  generatedAt?: string | number
  factsHash?: string
  scope?: {
    label?: string
    fingerprint?: string
  }
  reportMeta?: {
    enrichedTradeCount?: number
    checkInMatchedTradeCount?: number
    matchedDayCount?: number
  }
  baseline?: {
    tradeCount?: number
    winRate?: number | null
    expectancy?: number | null
    averagePnL?: number | null
    reliability?: string
  }
  comparisons?: PsychologyCoachComparisonFact[]
  topInsights?: Array<{
    id?: string
    category?: string
    headline?: string
    detail?: string
    sampleSize?: number
    reliability?: string
    winRate?: number | null
    averagePnL?: number | null
    expectancy?: number | null
  }>
  combinedPatterns?: Array<{
    id?: string
    headline?: string
    detail?: string
    sampleSize?: number
    reliability?: string
  }>
  trends?: Array<{
    headline?: string
    detail?: string
    recentSampleSize?: number
    priorSampleSize?: number
    reliability?: string
  }>
  checkInAggregates?: {
    matchedDayCount?: number
    averageSleepHours?: number | null
    averageStress?: number | null
    averageMood?: number | null
    averageConfidence?: number | null
    averageEnergy?: number | null
    averageFocus?: number | null
  }
  tradingRulesCompliance?: {
    adherencePercent?: number | null
    evaluated?: number
    followed?: number
    violated?: number
    topViolationRules?: Array<{
      ruleId?: string
      ruleLabel?: string
      violationCount?: number
      followedWinRate?: number | null
      violatedWinRate?: number | null
    }>
  }
  deterministicCoach?: {
    overview?: string
    doingWell?: string[]
    watchItems?: string[]
    recommendations?: string[]
  }
  guardrailFacts?: Record<string, unknown>
  dataGaps?: string[]
  hasMinimumData?: boolean
  scopeTradePsychology?: {
    averageConviction?: number | null
    averageExecutionRating?: number | null
    planAdherencePercent?: number | null
    psychologyCoveragePercent?: number
  }
  behavioralPatterns?: Array<{
    id?: string
    category?: string
    headline?: string
    detail?: string
    sampleSize?: number
    reliability?: string
  }>
}

const INITIAL_MODE_INSTRUCTION = `Answer the trader's psychology coaching question using ONLY the facts JSON.

Follow CONVERSATION STYLE and MARKDOWN LAYOUT from the system prompt.
Open with the direct answer in the first sentence. Support with evidence and **bold** stats when helpful.
Use descriptive ## headings only when the reply is substantive; otherwise stay in short paragraphs or bullets.
Give at most 2–3 actionable behavioral guardrails. Do not add a separate "next session" closing unless the user asks for planning.

When data is limited, say so briefly and avoid filler.`

const FOLLOW_UP_MODE_INSTRUCTION = `Answer as a follow-up psychology coach (stay concise: well under 100 words when possible unless depth is required).

Follow CONVERSATION STYLE and MARKDOWN LAYOUT from the system prompt.
Stay grounded in the facts payload. Cite specific numbers and sample sizes only when they change the advice.
If the question cannot be answered from facts, say what is missing and what to log next.
Prefer actionable behavioral improvements over restating dashboard statistics.`

/** Rounds coach-facing numeric fields in the facts JSON embedded in prompts only. */
export function formatPsychologyCoachFactsForPrompt(
  facts: PsychologyCoachFactsPayload
): PsychologyCoachFactsPayload {
  const roundWin = (v: number | null | undefined) =>
    roundNullableForPrompt(v, roundWinRateFractionForPrompt)
  const roundMoney = (v: number | null | undefined) =>
    roundNullableForPrompt(v, roundMoneyForPrompt)

  const baseline = facts.baseline
    ? {
        ...facts.baseline,
        winRate: roundWin(facts.baseline.winRate),
        expectancy: roundMoney(facts.baseline.expectancy),
        averagePnL: roundMoney(facts.baseline.averagePnL),
      }
    : facts.baseline

  const mapSide = (side: PsychologyCoachComparisonSide | undefined) => {
    if (!side) return side
    return {
      ...side,
      winRate: roundWin(side.winRate),
      expectancy: roundMoney(side.expectancy),
      averagePnL: roundMoney(side.averagePnL),
    }
  }

  const comparisons = facts.comparisons?.map((row) => ({
    ...row,
    left: mapSide(row.left),
    right: mapSide(row.right),
  }))

  const topInsights = facts.topInsights?.map((row) => ({
    ...row,
    winRate: roundWin(row.winRate),
    expectancy: roundMoney(row.expectancy),
    averagePnL: roundMoney(row.averagePnL),
  }))

  const checkInAggregates = facts.checkInAggregates
    ? {
        ...facts.checkInAggregates,
        averageSleepHours: roundMoney(facts.checkInAggregates.averageSleepHours),
        averageStress: roundMoney(facts.checkInAggregates.averageStress),
        averageMood: roundMoney(facts.checkInAggregates.averageMood),
        averageConfidence: roundMoney(facts.checkInAggregates.averageConfidence),
        averageEnergy: roundMoney(facts.checkInAggregates.averageEnergy),
        averageFocus: roundMoney(facts.checkInAggregates.averageFocus),
      }
    : facts.checkInAggregates

  const tradingRulesCompliance = facts.tradingRulesCompliance
    ? {
        ...facts.tradingRulesCompliance,
        adherencePercent: roundNullableForPrompt(
          facts.tradingRulesCompliance.adherencePercent,
          roundPercentForPrompt
        ),
        topViolationRules: facts.tradingRulesCompliance.topViolationRules?.map((row) => ({
          ...row,
          followedWinRate: roundWin(row.followedWinRate),
          violatedWinRate: roundWin(row.violatedWinRate),
        })),
      }
    : facts.tradingRulesCompliance

  return {
    ...facts,
    baseline,
    comparisons,
    topInsights,
    checkInAggregates,
    tradingRulesCompliance,
  }
}

export function buildPsychologyCoachUserPrompt(
  facts: PsychologyCoachFactsPayload,
  mode: string
): string {
  const displayFacts = formatPsychologyCoachFactsForPrompt(facts)
  const factsJson = JSON.stringify(displayFacts, null, 2)

  const modeInstruction =
    mode === "summary"
      ? `Write a concise personalized psychology summary (2-4 sentences) plus 2-4 bullet observations. Use ONLY numbers from the facts.`
      : mode === "reportSummary"
        ? `Write a brief Psychology Report review the trader can read in under 40 seconds.

Output format (Markdown):
1) One short paragraph (2–3 sentences max), then a blank line.
2) Then 2–4 bullet lines starting with "- " from top comparisons/trends only.
3) End with **Focus next:** and one sentence.`
      : mode === "followUp"
        ? FOLLOW_UP_MODE_INSTRUCTION
        : INITIAL_MODE_INSTRUCTION

  return `${modeInstruction}

Structured psychology facts (authoritative, do not recalculate):
${factsJson}`
}

type PsychologyOpenAiTurnMessage = {
  role: "system" | "user" | "assistant"
  content: string
}

/** OpenAI rejects some threads with back-to-back user/assistant turns. */
function coalesceConsecutiveTurnMessages(
  messages: Array<{ role: "user" | "assistant"; content: string }>
): Array<{ role: "user" | "assistant"; content: string }> {
  const out: Array<{ role: "user" | "assistant"; content: string }> = []
  for (const message of messages) {
    const prev = out[out.length - 1]
    if (prev && prev.role === message.role) {
      prev.content = `${prev.content}\n\n${message.content}`.trim()
    } else {
      out.push({ ...message, content: message.content.trim() })
    }
  }
  return out
}

export function buildPsychologyCoachOpenAiMessages(
  facts: PsychologyCoachFactsPayload,
  mode: string,
  priorMessages: Array<{ role: string; content: string }> = []
): PsychologyOpenAiTurnMessage[] {
  const trimmed = priorMessages
    .filter(
      (m) =>
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )
    .slice(-24)
    .map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content.trim(),
    }))

  const history = coalesceConsecutiveTurnMessages(trimmed)

  return [
    { role: "system", content: PSYCHOLOGY_COACH_SYSTEM_PROMPT },
    { role: "user", content: buildPsychologyCoachUserPrompt(facts, mode) },
    ...history,
  ]
}

/** Splits {@link buildPsychologyCoachOpenAiMessages} for `runTradeAiCompletion`. */
export function splitPsychologyCoachOpenAiTurn(messages: PsychologyOpenAiTurnMessage[]): {
  systemPrompt: string
  primaryUserPrompt: string
  priorMessages: Array<{ role: "user" | "assistant"; content: string }>
} {
  const systemPrompt = messages.find((m) => m.role === "system")?.content ?? PSYCHOLOGY_COACH_SYSTEM_PROMPT
  const anchorUser = messages.find((m) => m.role === "user")?.content ?? ""
  let prior = messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .slice(1)
    .map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }))

  let primaryUserPrompt = anchorUser
  if (prior[0]?.role === "user") {
    primaryUserPrompt = `${primaryUserPrompt}\n\n${prior[0].content}`.trim()
    prior = prior.slice(1)
  }
  prior = coalesceConsecutiveTurnMessages(prior)

  return { systemPrompt, primaryUserPrompt, priorMessages: prior }
}