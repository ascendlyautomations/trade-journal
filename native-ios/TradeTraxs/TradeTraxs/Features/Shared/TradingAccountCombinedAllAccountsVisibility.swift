import Foundation

/// Whether a trade counts toward combined (All Accounts) analytics — mirrors SQL
/// ``analytics_dashboard_trade_in_combined_aggregate`` and web ``tradeContributesToCombinedAllAccounts``.
nonisolated enum TradingAccountCombinedAllAccountsVisibility {
    static func map(from accounts: [TradingAccount]) -> [TradingAccountID: Bool] {
        Dictionary(uniqueKeysWithValues: accounts.map { ($0.id, $0.showInAccountDropdowns) })
    }

    static func contributes(
        tradeAccountID: TradingAccountID?,
        visibilityByAccountID: [TradingAccountID: Bool]
    ) -> Bool {
        guard let tradeAccountID else { return true }
        return visibilityByAccountID[tradeAccountID] ?? true
    }
}