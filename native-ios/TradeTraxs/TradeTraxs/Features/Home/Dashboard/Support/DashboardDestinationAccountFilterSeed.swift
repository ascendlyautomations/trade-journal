import Foundation

/// One-shot handoff: Dashboard account picker → destination surfaces (Trades, Calendar, Withdrawals, Trading Rules).
///
/// Does not sync back to the dashboard and is not persisted; destination pages keep their own scope storage.
@MainActor
enum DashboardDestinationAccountFilterSeed {
  private static var pending: DashboardAccountFilter?
  private(set) static var revision: UInt64 = 0

  static var hasPending: Bool { pending != nil }

  static func stage(_ filter: DashboardAccountFilter) {
    pending = filter
    revision &+= 1
    NotificationCenter.default.post(name: .dashboardDestinationAccountFilterSeedDidSet, object: nil)
  }

  static func consume() -> DashboardAccountFilter? {
    let value = pending
    pending = nil
    return value
  }
}

extension Notification.Name {
  static let dashboardDestinationAccountFilterSeedDidSet = Notification.Name(
    "dashboardDestinationAccountFilterSeedDidSet"
  )
}