import Foundation
import Observation

/// Broadcasts trading-account mutations so Dashboard / Calendar / Add Trade refresh without polling.
@Observable
@MainActor
final class AccountMutationStore {
    enum MutationKind: Equatable {
        case generic
        case payoutRecorded(TradingAccountID)
    }

    static let shared = AccountMutationStore()

    private(set) var revision: Int = 0
    private(set) var latestAccountID: TradingAccountID?
    private(set) var latestKind: MutationKind = .generic
    private(set) var latestOwnerAccountsByProfile: [ProfileID: [TradingAccount]] = [:]

    private init() {}

    func latestOwnerAccounts(for profileID: ProfileID) -> [TradingAccount]? {
        latestOwnerAccountsByProfile[profileID]
    }

    func noteAccountCreated(_ account: TradingAccount, allAccounts: [TradingAccount]) {
        latestKind = .generic
        latestAccountID = account.id
        latestOwnerAccountsByProfile[account.ownerProfileID] = allAccounts
        AccountPersistedCacheCoordinator.noteAccountsUpdated(allAccounts, viewerID: account.ownerProfileID)
        revision += 1
    }

    func noteAccountUpdated(
        _ account: TradingAccount,
        allAccounts: [TradingAccount],
        previous: TradingAccount? = nil
    ) {
        latestKind = .generic
        latestAccountID = account.id
        latestOwnerAccountsByProfile[account.ownerProfileID] = allAccounts
        AccountPersistedCacheCoordinator.noteAccountPatched(account, viewerID: account.ownerProfileID)
        revision += 1
        if let previous, previous.mode != account.mode {
            Task { @MainActor in
                let visible = AnalyticsLocalMutationRouter.visibleMonthBoundsForBulk()
                let scope = AnalyticsLocalMutationScopeBuilder.accountModeChanged(
                    viewerID: account.ownerProfileID,
                    accountID: account.id,
                    visibleMonth: visible
                )
                AnalyticsLocalMutationRouter.submit(kind: .account, scope: scope)
                ProfileAnalyticsOwnerInvalidation.invalidateOwnerSnapshot(viewerID: account.ownerProfileID)
            }
        }
    }

    func noteAccountsChanged(allAccounts: [TradingAccount], viewerID: ProfileID) {
        latestKind = .generic
        latestOwnerAccountsByProfile[viewerID] = allAccounts
        AccountPersistedCacheCoordinator.noteAccountsUpdated(allAccounts, viewerID: viewerID)
        revision += 1
    }

    /// Aligns in-session mutation snapshot with a full REST fetch (pull refresh) without broadcasting.
    func syncAuthoritativeOwnerAccounts(_ allAccounts: [TradingAccount], viewerID: ProfileID) {
        latestOwnerAccountsByProfile[viewerID] = allAccounts
        AccountPersistedCacheCoordinator.noteAccountsUpdated(allAccounts, viewerID: viewerID)
    }

    /// Live ledger or funded prop payout recorded, Withdrawals history and Dashboard cycles refresh.
    func notePayoutRecorded(accountID: TradingAccountID) {
        latestKind = .payoutRecorded(accountID)
        latestAccountID = accountID
        revision += 1
    }

    func invalidate() {
        latestAccountID = nil
        latestKind = .generic
        latestOwnerAccountsByProfile = [:]
        revision = 0
    }
}
