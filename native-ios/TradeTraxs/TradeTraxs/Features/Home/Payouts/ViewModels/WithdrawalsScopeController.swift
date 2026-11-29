import Foundation
import Observation

/// Withdrawals list account scope — persisted separately from the dashboard.
@MainActor
@Observable
final class WithdrawalsScopeController {
  private var scopeLoadedForProfile: ProfileID?

  private(set) var profileID: ProfileID?
  private(set) var accounts: [TradingAccount] = []

  var accountFilter: DashboardAccountFilter = .all

  func hydrate(profileID: ProfileID, accounts: [TradingAccount]) {
    self.profileID = profileID
    self.accounts = accounts

    if scopeLoadedForProfile != profileID {
      if let stored = WithdrawalsScopePersistence.load(profileID: profileID) {
        accountFilter = DashboardScopeFilterPersistence.accountFilter(from: stored.accountFilterKey)
      } else {
        accountFilter = .all
      }
      scopeLoadedForProfile = profileID
    }
    accountFilter = DashboardDestinationAccountFilterImport.sanitizedFilter(accountFilter, accounts: accounts)
  }

  /// Consumes a dashboard navigation handoff when present.
  @discardableResult
  func applyInheritedDashboardAccountFilterIfNeeded() -> Bool {
    guard let inherited = DashboardDestinationAccountFilterSeed.consume() else { return false }
    let resolved = DashboardDestinationAccountFilterImport.reconciledFilter(
      inherited,
      accounts: accounts,
      profileID: profileID
    )
    guard accountFilter != resolved else { return false }
    accountFilter = resolved
    persistIfNeeded()
    return true
  }

  func setAccountFilter(_ filter: DashboardAccountFilter) {
    let resolved = DashboardDestinationAccountFilterImport.reconciledFilter(
      filter,
      accounts: accounts,
      profileID: profileID
    )
    guard accountFilter != resolved else { return }
    ExperienceHaptics.play(.selection)
    accountFilter = resolved
    persistIfNeeded()
  }

  var accountMenuTitle: String {
    OwnerAccountFilterMenuSupport.menuTitle(
      filter: accountFilter,
      accounts: accounts,
      profileID: profileID
    )
  }

  var accountsForMenu: [TradingAccount] {
    let selectedID: TradingAccountID? = {
      if case .account(let id) = accountFilter { return id }
      return nil
    }()
    let resolved = OwnerAccountDropdownSupport.menuAccounts(
      profileID: profileID,
      fallback: accounts,
      preservingSelection: selectedID,
      detailCache: nil
    )
    return DashboardAccountScopePolicy.menuAccounts(from: resolved, preservingSelection: selectedID)
  }

  func handleAccountMutation(detailCache: DetailPresentationCache?) {
    guard let profileID else { return }
    guard let loaded = OwnerAccountMutationSync.sessionAccounts(
      profileID: profileID,
      detailCache: detailCache
    ) else { return }
    accounts = loaded
    let resolved = DashboardDestinationAccountFilterImport.reconciledFilter(
      accountFilter,
      accounts: loaded,
      profileID: profileID
    )
    guard accountFilter != resolved else { return }
    accountFilter = resolved
    persistIfNeeded()
  }

  func handleCopyTradingGroupsMutation() {
    guard let profileID else { return }
    let resolved = DashboardDestinationAccountFilterImport.reconciledFilter(
      accountFilter,
      accounts: accounts,
      profileID: profileID
    )
    guard accountFilter != resolved else { return }
    accountFilter = resolved
    persistIfNeeded()
  }

  private func persistIfNeeded() {
    guard let profileID else { return }
    WithdrawalsScopePersistence.save(
      profileID: profileID,
      stored: WithdrawalsScopePersistence.Stored(
        accountFilterKey: DashboardScopeFilterPersistence.accountFilterKey(for: accountFilter)
      )
    )
  }
}