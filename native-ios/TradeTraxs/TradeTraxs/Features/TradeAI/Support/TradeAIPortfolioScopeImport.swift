import Foundation

/// Applies a locked General Trade AI scope payload onto ``TradingRulesAnalyticsScopeController``.
@MainActor
enum TradeAIPortfolioScopeImport {
    static func apply(
        _ scope: TradeAIPortfolioScope,
        to controller: TradingRulesAnalyticsScopeController,
        accounts: [TradingAccount],
        profileID: ProfileID
    ) {
        if let start = scope.resolvedStartDate ?? scope.startDate,
           let end = scope.resolvedEndDate ?? scope.endDate,
           !start.isEmpty, !end.isEmpty
        {
            let formatter = DateFormatter()
            formatter.calendar = Calendar(identifier: .gregorian)
            formatter.locale = Locale(identifier: "en_US_POSIX")
            formatter.timeZone = TimeZone(secondsFromGMT: 0)
            formatter.dateFormat = "yyyy-MM-dd"
            if let s = formatter.date(from: start), let e = formatter.date(from: end) {
                controller.customDateInterval = DateInterval(start: s, end: e)
                controller.dateRange = .thirtyDays
                controller.hasUserSelectedDateRange = true
            }
        } else {
            switch scope.preset {
            case "last_7": controller.dateRange = .sevenDays
            case "last_30": controller.dateRange = .thirtyDays
            case "last_90": controller.dateRange = .ninetyDays
            case "all_time": controller.dateRange = .all
            case "custom":
                break
            default: break
            }
            if scope.preset != "custom" {
                controller.customDateInterval = nil
            }
        }

        let copyGroups = OwnerAccountFilterMenuSupport.copyGroups(for: profileID)
        if let key = scope.accountFilterKey?.trimmingCharacters(in: .whitespacesAndNewlines),
           !key.isEmpty
        {
            let restored = DashboardAccountFilterCopyTradingSupport.filter(fromPersistenceKey: key)
            controller.accountFilter = DashboardAccountFilterCopyTradingSupport.sanitizedFilter(
                restored,
                accounts: accounts,
                copyGroups: copyGroups
            )
        } else if let ids = scope.accountIds, ids.count == 1, let match = ids.first {
            controller.accountFilter = .account(TradingAccountID(match))
        } else if let ids = scope.accountIds, ids.count > 1 {
            let idSet = Set(ids)
            if let matchedGroup = copyGroups.first(where: { group in
                DashboardAccountFilterCopyTradingSupport
                    .accountIDs(forGroupID: group.id, groups: copyGroups) == idSet
            }) {
                controller.accountFilter = .copyTradingGroup(matchedGroup.id)
            } else {
                let linked = DashboardAccountFilterCopyTradingSupport.linkedAccountIDs(from: copyGroups)
                controller.accountFilter = idSet == linked ? .copyTradingAll : .all
            }
        } else {
            controller.accountFilter = .all
        }

        if let modeRaw = scope.accountMode?.trimmingCharacters(in: .whitespacesAndNewlines),
           !modeRaw.isEmpty,
           let mode = ProfileStatisticsMetrics.Mode(rawValue: modeRaw)
        {
            controller.accountTypeFilter = mode
        }

        if scope.showPublicOnly == true {
            controller.showPublicOnly = true
        } else if scope.showPublicOnly == false {
            controller.showPublicOnly = false
        }

    }
}