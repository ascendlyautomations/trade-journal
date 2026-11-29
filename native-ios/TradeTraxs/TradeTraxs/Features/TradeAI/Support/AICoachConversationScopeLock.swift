import Foundation

/// Server and client agree: scope is fixed once a conversation has successful turns or `scopeLocked` is set.
nonisolated enum AICoachConversationScopeLock {
    nonisolated static func isEffectivelyLocked(
        scope: TradeAIPortfolioScope?,
        hasPersistedTurns: Bool
    ) -> Bool {
        if scope?.scopeLocked == true { return true }
        if hasPersistedTurns, scope != nil { return true }
        return false
    }

    nonisolated static func lockedLabel(
        scope: TradeAIPortfolioScope?,
        fallbackScopeLabel: String?
    ) -> String? {
        presentation(
            scope: scope,
            filter: nil,
            accounts: [],
            fallbackScopeLabel: fallbackScopeLabel
        )?.primary
    }

  nonisolated static func presentation(
        scope: TradeAIPortfolioScope?,
        filter: DashboardClientScopeFilter?,
        accounts: [TradingAccount],
        fallbackScopeLabel: String?
    ) -> TradeAIPortfolioScopePresentation.Labels? {
        TradeAIPortfolioScopePresentation.presentation(
            scope: scope,
            filter: filter,
            accounts: accounts,
            fallbackScopeLabel: fallbackScopeLabel
        )
    }
}