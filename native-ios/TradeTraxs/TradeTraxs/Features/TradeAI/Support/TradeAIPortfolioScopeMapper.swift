import Foundation

/// Maps dashboard scope filters to the BFF `AiPortfolioScope` contract.
nonisolated enum TradeAIPortfolioScopeMapper {
    static func map(
        _ filter: DashboardClientScopeFilter,
        accounts: [TradingAccount]
    ) -> TradeAIPortfolioScope {
        let shared = sharedFields(from: filter, accounts: accounts)

        if let custom = filter.customInterval {
            return TradeAIPortfolioScope(
                preset: "custom",
                accountIds: shared.accountIds,
                startDate: dayString(custom.start),
                endDate: dayString(custom.end),
                accountMode: shared.accountMode,
                showPublicOnly: shared.showPublicOnly,
                dedupeCopyMetrics: shared.dedupeCopyMetrics
            )
        }

        switch filter.dateRange {
        case .all:
            return TradeAIPortfolioScope(
                preset: "all_time",
                accountIds: shared.accountIds,
                accountMode: shared.accountMode,
                showPublicOnly: shared.showPublicOnly,
                dedupeCopyMetrics: shared.dedupeCopyMetrics
            )
        case .sevenDays:
            return TradeAIPortfolioScope(
                preset: "last_7",
                accountIds: shared.accountIds,
                accountMode: shared.accountMode,
                showPublicOnly: shared.showPublicOnly,
                dedupeCopyMetrics: shared.dedupeCopyMetrics
            )
        case .thirtyDays:
            return TradeAIPortfolioScope(
                preset: "last_30",
                accountIds: shared.accountIds,
                accountMode: shared.accountMode,
                showPublicOnly: shared.showPublicOnly,
                dedupeCopyMetrics: shared.dedupeCopyMetrics
            )
        case .ninetyDays:
            return TradeAIPortfolioScope(
                preset: "last_90",
                accountIds: shared.accountIds,
                accountMode: shared.accountMode,
                showPublicOnly: shared.showPublicOnly,
                dedupeCopyMetrics: shared.dedupeCopyMetrics
            )
        case .oneYear:
            let end = Date()
            let start = Calendar.current.date(byAdding: .day, value: -365, to: end) ?? end
            return TradeAIPortfolioScope(
                preset: "custom",
                accountIds: shared.accountIds,
                startDate: dayString(start),
                endDate: dayString(end),
                accountMode: shared.accountMode,
                showPublicOnly: shared.showPublicOnly,
                dedupeCopyMetrics: shared.dedupeCopyMetrics
            )
        case .ytd:
            let end = Date()
            let year = Calendar.current.component(.year, from: end)
            var comps = DateComponents()
            comps.year = year
            comps.month = 1
            comps.day = 1
            let start = Calendar.current.date(from: comps) ?? end
            return TradeAIPortfolioScope(
                preset: "custom",
                accountIds: shared.accountIds,
                startDate: dayString(start),
                endDate: dayString(end),
                accountMode: shared.accountMode,
                showPublicOnly: shared.showPublicOnly,
                dedupeCopyMetrics: shared.dedupeCopyMetrics
            )
        }
    }

    private static func sharedFields(
        from filter: DashboardClientScopeFilter,
        accounts: [TradingAccount]
    ) -> (accountIds: [String]?, accountMode: String, showPublicOnly: Bool, dedupeCopyMetrics: Bool) {
        (
            accountIds: accountIds(from: filter, accounts: accounts),
            accountMode: filter.accountMode.rawValue,
            showPublicOnly: filter.showPublicOnly,
            dedupeCopyMetrics: DashboardAccountFilterCopyTradingSupport.shouldDedupeCopyMetrics(
                for: filter.accountFilter
            )
        )
    }

    private static func accountIds(
        from filter: DashboardClientScopeFilter,
        accounts: [TradingAccount]
    ) -> [String]? {
        switch filter.accountFilter {
        case .all:
            return nil
        case .account(let id):
            return [id.rawValue]
        case .copyTradingAll:
            let groups = filter.copyTradingGroups
            let linked = DashboardAccountFilterCopyTradingSupport.linkedAccountIDs(from: groups)
            let ids = accounts.map(\.id.rawValue).filter { linked.contains($0) }
            return ids.isEmpty ? nil : ids
        case .copyTradingGroup(let groupKey):
            let scoped = DashboardAccountFilterCopyTradingSupport.accountIDs(
                forGroupID: groupKey,
                groups: filter.copyTradingGroups
            )
            let ids = accounts.map(\.id.rawValue).filter { scoped.contains($0) }
            return ids.isEmpty ? nil : ids
        }
    }

    private static func dayString(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: date)
    }
}