import Foundation

/// Resolves dashboard-equivalent scope for psychology analytics when Dashboard is not hydrated.
nonisolated enum PsychologyAnalyticsScopeResolver {
    struct Resolved: Sendable, Equatable {
        var filter: DashboardClientScopeFilter
        var label: String
        var fingerprint: String
    }

    /// Default when no persisted dashboard filters exist, matches ``DashboardScopeFilterDraft.defaults``.
    static func defaultScope(linkedAccountModes: [TradingAccountID: TradingAccountMode]) -> Resolved {
        buildResolved(
            profileID: nil,
            stored: nil,
            linkedAccountModes: linkedAccountModes
        )
    }

    static func resolve(
        profileID: ProfileID,
        linkedAccountModes: [TradingAccountID: TradingAccountMode]
    ) -> Resolved {
        let stored =
            PsychologyAnalyticsScopePersistence.load(profileID: profileID)
            ?? DashboardScopeFilterPersistence.load(profileID: profileID)
        return buildResolved(
            profileID: profileID,
            stored: stored,
            linkedAccountModes: linkedAccountModes
        )
    }

    static func resolve(
        profileID: ProfileID,
        stored: DashboardScopeFilterPersistence.Stored?,
        linkedAccountModes: [TradingAccountID: TradingAccountMode]
    ) -> Resolved {
        buildResolved(
            profileID: profileID,
            stored: stored,
            linkedAccountModes: linkedAccountModes
        )
    }

    static func resolve(
        filter: DashboardClientScopeFilter,
        profileID: ProfileID,
        accounts: [TradingAccount] = []
    ) -> Resolved {
        let label = scopeLabel(for: filter, accounts: accounts)
        let resolvedFingerprint = Self.fingerprint(profileID: profileID, scope: filter)
        return Resolved(filter: filter, label: label, fingerprint: resolvedFingerprint)
    }

    private static func buildResolved(
        profileID: ProfileID?,
        stored: DashboardScopeFilterPersistence.Stored?,
        linkedAccountModes: [TradingAccountID: TradingAccountMode]
    ) -> Resolved {
        var dateRange = DashboardDateRange.thirtyDays
        var customInterval: DateInterval?
        var accountMode = ProfileStatisticsMetrics.Mode.all
        var showPublicOnly = false
        var accountFilter = DashboardAccountFilter.all

        if let stored {
            if let raw = stored.dateRangeRaw,
               let range = DashboardDateRange(rawValue: raw)
            {
                dateRange = range
            }
            if let start = stored.customStart, let end = stored.customEnd {
                customInterval = DashboardScopeFilterSupport.normalizedCustomInterval(start: start, end: end)
            }
            if let modeRaw = stored.accountModeRaw,
               DashboardScopeFilterSupport.dashboardAccountTypeCases.contains(where: { $0.rawValue == modeRaw }),
               let mode = ProfileStatisticsMetrics.Mode(rawValue: modeRaw)
            {
                accountMode = mode
            }
            if let publicOnly = stored.showPublicOnly {
                showPublicOnly = publicOnly
            }
            accountFilter = DashboardScopeFilterPersistence.accountFilter(from: stored.accountFilterKey)
        }

        let filter = DashboardClientScopeFilter(
            accountFilter: accountFilter,
            dateRange: dateRange,
            customInterval: customInterval,
            accountMode: accountMode,
            showPublicOnly: showPublicOnly,
            linkedAccountModes: linkedAccountModes
        )
        let label = scopeLabel(for: filter)
        let resolvedFingerprint: String
        if let profileID {
            resolvedFingerprint = Self.fingerprint(profileID: profileID, scope: filter)
        } else {
            resolvedFingerprint = Self.fingerprint(scope: filter)
        }
        return Resolved(filter: filter, label: label, fingerprint: resolvedFingerprint)
    }

    static func scopeLabel(
        for scope: DashboardClientScopeFilter,
        accounts: [TradingAccount] = []
    ) -> String {
        let timeframe = DashboardScopeFilterSupport.compactTimeLabel(
            dateRange: scope.dateRange,
            customInterval: scope.customInterval
        )
        let account = DashboardAccountFilterCopyTradingSupport.menuTitle(
            for: scope.accountFilter,
            accounts: accounts,
            copyGroups: scope.copyTradingGroups
        )
        var parts = [timeframe, account]
        if scope.accountMode != .all {
            parts.append(DashboardScopeFilterSupport.accountTypeTitle(scope.accountMode))
        }
        if scope.showPublicOnly {
            parts.append("Public only")
        }
        return parts.joined(separator: " · ")
    }

    static func fingerprint(scope: DashboardClientScopeFilter) -> String {
        let custom = scope.customInterval.map { "\($0.start.timeIntervalSince1970)-\($0.end.timeIntervalSince1970)" } ?? ""
        let visibility = scope.accountShowInDropdowns
            .sorted { $0.key.rawValue < $1.key.rawValue }
            .map { "\($0.key.rawValue):\($0.value ? 1 : 0)" }
            .joined(separator: ",")
        return [
            scope.accountFilter.storageKey,
            scope.dateRange.rawValue,
            custom,
            scope.accountMode.rawValue,
            scope.showPublicOnly ? "public" : "allVis",
            visibility,
        ].joined(separator: "|")
    }

    static func fingerprint(profileID: ProfileID, scope: DashboardClientScopeFilter) -> String {
        "\(profileID.rawValue)|\(fingerprint(scope: scope))"
    }
}

private extension DashboardAccountFilter {
    nonisolated var storageKey: String {
        DashboardAccountFilterCopyTradingSupport.persistenceKey(for: self)
    }
}
