import Foundation

/// Applies a locked conversation scope payload onto ``AICoachScopeController``.
@MainActor
enum TradeAIPortfolioScopeImport {
    static func apply(
        _ scope: TradeAIPortfolioScope,
        to controller: AICoachScopeController,
        accounts: [TradingAccount],
        profileID: ProfileID,
        preserveUnresolvedCopyScope: Bool = false
    ) {
        applyDateRange(from: scope, to: controller)

        let copyGroups = OwnerAccountFilterMenuSupport.copyGroups(for: profileID)
        if let key = scope.accountFilterKey?.trimmingCharacters(in: .whitespacesAndNewlines),
           !key.isEmpty
        {
            if key == "all" {
                controller.accountFilter = .all
            } else {
                controller.accountFilter = DashboardAccountFilterCopyTradingSupport.restoredFilter(
                    fromPersistenceKey: key,
                    accounts: accounts,
                    copyGroups: copyGroups,
                    preserveUnresolvedCopyScope: preserveUnresolvedCopyScope
                )
            }
        } else if let ids = scope.accountIds, ids.count == 1, let match = ids.first {
            controller.accountFilter = preserveUnresolvedCopyScope
                ? .account(TradingAccountID(match))
                : DashboardAccountFilterCopyTradingSupport.sanitizedFilter(
                    .account(TradingAccountID(match)),
                    accounts: accounts,
                    copyGroups: copyGroups
                )
        } else if let ids = scope.accountIds, ids.count > 1 {
            let idSet = Set(ids)
            if let matchedGroup = copyGroups.first(where: { group in
                DashboardAccountFilterCopyTradingSupport
                    .accountIDs(forGroupID: group.id, groups: copyGroups) == idSet
            }) {
                controller.accountFilter = .copyTradingGroup(matchedGroup.id)
            } else if preserveUnresolvedCopyScope {
                controller.accountFilter = .copyTradingAll
            } else {
                let linked = DashboardAccountFilterCopyTradingSupport.linkedAccountIDs(from: copyGroups)
                controller.accountFilter = idSet == linked ? .copyTradingAll : .all
            }
        } else if !preserveUnresolvedCopyScope {
            controller.accountFilter = .all
        }

        if let modeRaw = scope.accountMode?.trimmingCharacters(in: .whitespacesAndNewlines),
           !modeRaw.isEmpty,
           let mode = ProfileStatisticsMetrics.Mode(rawValue: modeRaw)
        {
            controller.accountTypeFilter = mode
        } else if preserveUnresolvedCopyScope {
            controller.accountTypeFilter = .all
        }

        if scope.showPublicOnly == true {
            controller.showPublicOnly = true
        } else if scope.showPublicOnly == false {
            controller.showPublicOnly = false
        }
    }

    private static func applyDateRange(
        from scope: TradeAIPortfolioScope,
        to controller: AICoachScopeController
    ) {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "yyyy-MM-dd"

        let startRaw = scope.resolvedStartDate ?? scope.startDate
        let endRaw = scope.resolvedEndDate ?? scope.endDate
        if let startRaw, let endRaw,
           let s = formatter.date(from: startRaw),
           let e = formatter.date(from: endRaw)
        {
            controller.customDateInterval = DashboardScopeFilterSupport.normalizedCustomInterval(start: s, end: e)
            controller.dateRange = .thirtyDays
            controller.hasUserSelectedDateRange = true
            return
        }

        switch scope.preset {
        case "last_7": controller.dateRange = .sevenDays
        case "last_30": controller.dateRange = .thirtyDays
        case "last_90": controller.dateRange = .ninetyDays
        case "all_time": controller.dateRange = .all
        case "custom":
            break
        default:
            break
        }
        if scope.preset != "custom" {
            controller.customDateInterval = nil
            if scope.preset != "all_time" {
                controller.hasUserSelectedDateRange = true
            }
        }
    }
}