import Foundation

/// Locked-scope labels for General / Psychology Trade AI (account · type · time; detail on second line).
nonisolated enum TradeAIPortfolioScopePresentation {
    struct Labels: Equatable, Sendable {
        var primary: String
        var detail: String?
    }

    static func labels(
        for filter: DashboardClientScopeFilter,
        accounts: [TradingAccount]
    ) -> Labels {
        let account = DashboardAccountFilterCopyTradingSupport.menuTitle(
            for: filter.accountFilter,
            accounts: accounts,
            copyGroups: filter.copyTradingGroups
        )
        let time = DashboardScopeFilterSupport.compactTimeLabel(
            dateRange: filter.dateRange,
            customInterval: filter.customInterval
        )
        var primaryParts = [account]
        if filter.accountMode != .all {
            primaryParts.append(DashboardScopeFilterSupport.accountTypeTitle(filter.accountMode))
        }
        primaryParts.append(time)

        var detailParts: [String] = []
        if filter.showPublicOnly {
            detailParts.append("Public only")
        }
        if DashboardAccountFilterCopyTradingSupport.shouldDedupeCopyMetrics(for: filter.accountFilter) {
            detailParts.append("Deduped copy metrics")
        }

        return Labels(
            primary: primaryParts.joined(separator: " · "),
            detail: detailParts.isEmpty ? nil : detailParts.joined(separator: " · ")
        )
    }

    static func isLegacyDateOnlyLabel(_ label: String) -> Bool {
        let trimmed = label.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return true }
        if trimmed.contains("·") { return false }
        let lower = trimmed.lowercased()
        if lower == "all time" { return true }
        if lower.hasPrefix("last "), lower.contains("day") { return true }
        if lower.hasPrefix("custom") { return true }
        return true
    }

    static func presentation(
        scope: TradeAIPortfolioScope?,
        filter: DashboardClientScopeFilter?,
        accounts: [TradingAccount],
        fallbackScopeLabel: String?
    ) -> Labels? {
        if let scope {
            let primaryStored = scope.scopeLabel?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            let detailStored = scope.scopeDetailLabel?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""

            if !primaryStored.isEmpty, !isLegacyDateOnlyLabel(primaryStored) {
                return Labels(
                    primary: primaryStored,
                    detail: detailStored.isEmpty ? nil : detailStored
                )
            }
            if let filter {
                return labels(for: filter, accounts: accounts)
            }
        } else if let fallback = fallbackScopeLabel?.trimmingCharacters(in: .whitespacesAndNewlines),
                  !fallback.isEmpty,
                  !isLegacyDateOnlyLabel(fallback)
        {
            return Labels(primary: fallback, detail: nil)
        } else if let filter {
            return labels(for: filter, accounts: accounts)
        }
        return nil
    }

    static func applyPresentation(
        to scope: inout TradeAIPortfolioScope,
        filter: DashboardClientScopeFilter,
        accounts: [TradingAccount]
    ) {
        let rendered = labels(for: filter, accounts: accounts)
        scope.accountFilterKey = DashboardAccountFilterCopyTradingSupport.persistenceKey(
            for: filter.accountFilter
        )
        scope.scopeLabel = rendered.primary
        scope.scopeDetailLabel = rendered.detail
    }
}