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
        } else if let preset = scope.preset, preset != "custom" {
            switch preset {
            case "last_7": controller.dateRange = .sevenDays
            case "last_30": controller.dateRange = .thirtyDays
            case "last_90": controller.dateRange = .ninetyDays
            case "all_time": controller.dateRange = .all
            default: break
            }
            controller.customDateInterval = nil
        }

        if let ids = scope.accountIds, ids.count == 1, let match = ids.first,
           let accountID = TradingAccountID(match)
        {
            controller.accountFilter = .account(accountID)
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

        _ = accounts
        _ = profileID
    }
}