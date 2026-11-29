import Foundation

/// Full owner REST snapshot is canonical for account metadata across Dashboard and Manage Accounts.
@MainActor
enum OwnerAccountAuthoritativeSync {
    static func sorted(_ accounts: [TradingAccount]) -> [TradingAccount] {
        accounts.sorted {
            $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending
        }
    }

    static func fetchCanonicalOwnerAccounts(
        profileID: ProfileID,
        detailCache: DetailPresentationCache?,
        repository: any TradeRepository,
        forceNetwork: Bool
    ) async throws -> [TradingAccount] {
        let loaded = try await SessionAccountsStore.shared.accounts(
            for: profileID,
            detailCache: detailCache,
            repository: repository,
            forceNetwork: forceNetwork,
            requiresFullOwnerSnapshot: true
        )
        return sorted(loaded)
    }

    /// Writes REST-shaped rows to session, disk, detail cache, and mutation snapshot without a broadcast revision.
    static func publishAuthoritativeSnapshot(
        _ accounts: [TradingAccount],
        profileID: ProfileID,
        detailCache: DetailPresentationCache?
    ) {
        let ordered = sorted(accounts)
        SessionAccountsStore.shared.seed(ordered, for: profileID, detailCache: detailCache, kind: .rest)
        AccountMutationStore.shared.syncAuthoritativeOwnerAccounts(ordered, viewerID: profileID)
        OwnerAccountMutationSync.seedDetailCacheIfNeeded(ordered, profileID: profileID, detailCache: detailCache)
    }
}