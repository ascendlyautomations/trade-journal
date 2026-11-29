import Foundation

/// Session-scoped psychology coach state, deterministic facts always; AI summaries cached by hash.
@MainActor
final class PsychologyCoachSessionStore {
    static let shared = PsychologyCoachSessionStore()

    private(set) var facts: PsychologyCoachFacts?
    private(set) var portfolioScope: TradeAIPortfolioScope?
    private(set) var deterministicSummary: PsychologyCoachSummary?
    private(set) var cachedAIExplanation: String?
    private(set) var cachedAIHash: String?
    private(set) var aiStale = false
  /// When set, ``PsychologyCoachView`` reopens this persisted thread from Messages.
    private(set) var pendingReopenConversationID: AIConversationID?
    /// Last active Psychology thread (restore on coach reopen when not entering from analytics).
    private(set) var lastActiveConversationID: AIConversationID?

    private init() {}

    func noteReopenConversation(id: AIConversationID) {
        pendingReopenConversationID = id
    }

    func clearReopenConversation() {
        pendingReopenConversationID = nil
    }

    func noteActiveConversation(id: AIConversationID?) {
        lastActiveConversationID = id
    }

    func update(
        facts: PsychologyCoachFacts,
        summary: PsychologyCoachSummary,
        portfolioScope: TradeAIPortfolioScope
    ) {
        self.facts = facts
        self.portfolioScope = portfolioScope
        deterministicSummary = summary
        if cachedAIHash != facts.factsHash {
            aiStale = cachedAIHash != nil
        }
    }

    func applyCachedAI(explanation: String, factsHash: String) {
        cachedAIExplanation = explanation
        cachedAIHash = factsHash
        aiStale = false
    }

    func clearAICache() {
        cachedAIExplanation = nil
        cachedAIHash = nil
        aiStale = false
    }

    func applyPortfolioScope(_ scope: TradeAIPortfolioScope?) {
        portfolioScope = scope
    }

    /// Scorecard / switcher entry when facts exist but analytics scope was not published.
    func reconcilePortfolioScopeForCoachEntry() {
        guard facts != nil, portfolioScope == nil else { return }
        var scope = TradeAIPortfolioScope(
            preset: "all_time",
            accountIds: nil,
            startDate: nil,
            endDate: nil,
            accountMode: nil,
            showPublicOnly: nil,
            dedupeCopyMetrics: nil,
            scopeLabel: facts?.scope.label,
            scopeDetailLabel: nil,
            scopeDescription: nil,
            accountFilterKey: nil,
            scopeLocked: false,
            resolvedStartDate: nil,
            resolvedEndDate: nil
        )
        scope.scopeLocked = false
        portfolioScope = scope
    }

    func invalidate() {
        facts = nil
        portfolioScope = nil
        deterministicSummary = nil
        clearAICache()
        lastActiveConversationID = nil
    }
}
