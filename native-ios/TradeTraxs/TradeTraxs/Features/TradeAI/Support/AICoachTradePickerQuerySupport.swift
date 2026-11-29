import Foundation

/// Maps dashboard time-period UI to journal `TradeHistoryQuery` bounds (6 PM ET entry_time on server).
nonisolated enum AICoachTradePickerQuerySupport {
    static func tradeHistoryQuery(
        timePeriod: DashboardTimePeriodPicker,
        customStart: Date?,
        customEnd: Date?,
        searchText: String,
        baseFilters: TradeHistoryFilters = TradeHistoryFilters(),
        now: Date = Date()
    ) -> TradeHistoryQuery {
        var filters = baseFilters
        switch timePeriod {
        case .all:
            filters.dateRange = .allTime
        case .custom:
            filters.dateRange = .custom
            filters.customStart = customStart
            filters.customEnd = customEnd
        default:
            if let preset = timePeriod.dateRange {
                let scope = DashboardClientScopeFilter(
                    accountFilter: .all,
                    dateRange: preset,
                    customInterval: nil,
                    accountMode: .all,
                    showPublicOnly: false
                )
                if let start = DashboardScopeFilterSupport.analyticsLowerBound(for: scope, now: now) {
                    filters.dateRange = .custom
                    filters.customStart = start
                } else {
                    filters.dateRange = .allTime
                }
            } else {
                filters.dateRange = .allTime
            }
        }
        return TradeHistoryQuery(filters: filters, searchText: searchText)
    }
}