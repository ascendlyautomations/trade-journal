import Foundation

/// TradeTraxs AI copy style, user-facing LLM prose only (not user-authored content).
///
/// See `lib/aiCopyStyle.md` and `lib/normalizeAIGeneratedText.ts` (web SoT).
nonisolated enum AIGeneratedTextNormalizer {
    static func normalize(_ text: String) -> String {
        GeneratedProseNormalizer.normalize(text)
    }

    /// Coach assistant prose: em-dash policy + Markdown block spacing for rendering.
    static func normalizeCoachReply(_ text: String) -> String {
        CoachMarkdownProsePreparer.prepare(normalize(text))
    }
}
