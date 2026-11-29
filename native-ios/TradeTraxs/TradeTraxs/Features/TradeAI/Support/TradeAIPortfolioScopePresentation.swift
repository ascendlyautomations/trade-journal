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
            let detailStored = sanitizedDetail(scope.scopeDetailLabel)

            if !primaryStored.isEmpty, !isLegacyDateOnlyLabel(primaryStored) {
                return Labels(
                    primary: primaryStored,
                    detail: detailStored
                )
            }
            if scope.scopeLocked == true {
                let accountTitle = DashboardAccountFilterCopyTradingSupport.menuTitle(
                    for: scope,
                    accounts: accounts,
                    copyGroups: filter?.copyTradingGroups ?? []
                )
                let time = timeLabel(for: scope)
                var primaryParts = [accountTitle]
                if let mode = scope.accountMode?.trimmingCharacters(in: .whitespacesAndNewlines),
                   !mode.isEmpty,
                   mode != ProfileStatisticsMetrics.Mode.all.rawValue
                {
                    let parsed = ProfileStatisticsMetrics.Mode(rawValue: mode) ?? .all
                    if parsed != .all {
                        primaryParts.append(DashboardScopeFilterSupport.accountTypeTitle(parsed))
                    }
                } else if let filter, filter.accountMode != .all {
                    primaryParts.append(DashboardScopeFilterSupport.accountTypeTitle(filter.accountMode))
                }
                primaryParts.append(time)
                return Labels(
                    primary: primaryParts.joined(separator: " · "),
                    detail: detailStored ?? (filter.map { labels(for: $0, accounts: accounts).detail } ?? nil)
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

    private static func sanitizedDetail(_ raw: String?) -> String? {
        guard let raw else { return nil }
        let parts = raw
            .split(separator: "·")
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty && $0.lowercased() != "deduped copy metrics" }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    private static func timeLabel(for scope: TradeAIPortfolioScope) -> String {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "yyyy-MM-dd"
        if let startRaw = scope.resolvedStartDate ?? scope.startDate,
           let endRaw = scope.resolvedEndDate ?? scope.endDate,
           let start = formatter.date(from: startRaw),
           let end = formatter.date(from: endRaw)
        {
            return DashboardScopeFilterSupport.compactTimeLabel(
                dateRange: .thirtyDays,
                customInterval: DateInterval(start: start, end: end)
            )
        }
        switch scope.preset {
        case "last_7": return DashboardScopeFilterSupport.compactTimeLabel(dateRange: .sevenDays, customInterval: nil)
        case "last_30": return DashboardScopeFilterSupport.compactTimeLabel(dateRange: .thirtyDays, customInterval: nil)
        case "last_90": return DashboardScopeFilterSupport.compactTimeLabel(dateRange: .ninetyDays, customInterval: nil)
        case "all_time": return DashboardScopeFilterSupport.compactTimeLabel(dateRange: .all, customInterval: nil)
        default:
            return scope.scopeLabel?.trimmingCharacters(in: .whitespacesAndNewlines) ?? "All Time"
        }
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
        scope.accountFilterDisplayName = DashboardAccountFilterCopyTradingSupport.menuTitle(
            for: filter.accountFilter,
            accounts: accounts,
            copyGroups: filter.copyTradingGroups
        )
        scope.scopeLabel = rendered.primary
        scope.scopeDetailLabel = rendered.detail
    }
}