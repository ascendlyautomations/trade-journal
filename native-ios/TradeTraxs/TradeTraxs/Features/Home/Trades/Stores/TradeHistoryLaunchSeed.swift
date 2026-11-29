import Foundation

/// Ephemeral handoff from Dashboard chart taps → Trade History.
///
/// Not a domain model, presentation-only seed consumed once on Trade History open.
/// Uses existing ``TradeHistoryFilters`` plus optional local-only constraints.
@MainActor
enum TradeHistoryLaunchSeed {
    typealias HoldSecondsRange = TradeHistoryHoldDurationBuckets.SecondsRange

    struct Payload: Equatable, Sendable {
        var filters: TradeHistoryFilters
        var searchText: String = ""
        /// `Calendar` weekday (1 = Sunday … 7 = Saturday).
        var weekday: Int? = nil
        /// Hour of day `0...23` (entry time).
        var hour: Int? = nil
        /// Matches ``Trade.sessionLabel`` (case-insensitive contains).
        var sessionLabel: String? = nil
        /// Legacy hold seed — migrated into ``TradeHistoryFilters.holdDurationBucket``.
        var holdSecondsRange: HoldSecondsRange? = nil
    }

    private static var pending: Payload?
    /// Bumps whenever a dashboard drilldown overwrites the pending handoff.
    private(set) static var revision: UInt64 = 0

    static var hasPending: Bool { pending != nil }

    static func set(_ payload: Payload) {
        pending = payload
        revision &+= 1
        NotificationCenter.default.post(name: .tradeHistoryLaunchSeedDidSet, object: nil)
    }

    static func consume() -> Payload? {
        let value = pending
        pending = nil
        return value
    }

    /// Maps Dashboard histogram bucket labels to duration ranges.
    static func holdRange(forBucketLabel label: String) -> HoldSecondsRange? {
        TradeHistoryHoldDurationBuckets.range(forLabel: label)
    }

    static func calendarWeekday(forHeatmapLabel label: String) -> Int? {
        switch label {
        case "Sun": return 1
        case "Mon": return 2
        case "Tue": return 3
        case "Wed": return 4
        case "Thu": return 5
        case "Fri": return 6
        case "Sat": return 7
        default: return nil
        }
    }
}

extension Notification.Name {
    static let tradeHistoryLaunchSeedDidSet = Notification.Name("tradeHistoryLaunchSeedDidSet")
}