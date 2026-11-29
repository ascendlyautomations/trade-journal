# TradeTraxs AI copy style

Permanent convention for all **AI-generated**, user-facing prose in TradeTraxs (web, iOS, BFF).

## Rules

- **Never use em dashes (`—`).** Use commas instead.
- Run every LLM reply through `normalizeAIGeneratedText()` in `lib/normalizeAIGeneratedText.ts` before returning or displaying it.
- Coach replies (Trade / General Trade / Psychology) use `normalizeAICoachProseResponse()` (em dash + Markdown layout + light numeric tidy) in `lib/normalizeCoachMarkdownProse.ts`.
- Shared prompt rules live in `lib/aiCoachResponseGuidelines.ts` and `lib/aiCoachNumericFormatting.ts`.
- Add the same rule to shared/system prompts so models emit fewer em dashes; **normalization remains the final safeguard**.

## Scope

**Apply normalization to:**

- Trade AI Analyst replies
- Psychology Coach / report AI summaries
- Any future feature using the shared OpenAI BFF routes

**Do not apply to:**

- User-written posts, trade descriptions, comments, DMs
- Usernames, URLs, filenames, broker imports, code
- Structured JSON extraction payloads (unless a specific string field is AI prose)

## Implementation

- **Server:** `normalizeAICoachProseResponse()` at OpenAI completion (`lib/server/ai/aiOpenAiTurn.ts`) and legacy routes; normalized text is what gets persisted.
- **API load / web:** stored assistant rows may be re-normalized on display (idempotent).
- **iOS:** `AIGeneratedTextNormalizer.normalizeCoachReply` on live turns and history load, plus `CoachMarkdownProsePreparer` at render (`AICoachMarkdownText`).
