import Foundation

/// Applies a staged dashboard account filter onto a destination scope controller (account only).
@MainActor
enum DashboardDestinationAccountFilterImport {
  static func reconciledFilter(
    _ inherited: DashboardAccountFilter,
    accounts: [TradingAccount],
    profileID: ProfileID?
  ) -> DashboardAccountFilter {
    OwnerAccountMutationSync.reconciledAccountFilter(
      inherited,
      accounts: accounts,
      profileID: profileID
    )
  }

  static func sanitizedFilter(
    _ inherited: DashboardAccountFilter,
    accounts: [TradingAccount]
  ) -> DashboardAccountFilter {
    DashboardAccountScopePolicy.sanitizedFilter(inherited, accounts: accounts)
  }
}