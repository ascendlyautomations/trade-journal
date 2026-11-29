import XCTest
@testable import TradeTraxs

@MainActor
final class OwnerAccountAuthoritativeSyncTests: XCTestCase {
    override func setUp() {
        super.setUp()
        SessionAccountsStore.shared.invalidate()
        AccountMutationStore.shared.invalidate()
    }

    override func tearDown() {
        SessionAccountsStore.shared.invalidate()
        AccountMutationStore.shared.invalidate()
        super.tearDown()
    }

    func testSessionAccountsPrefersRestSnapshotOverStaleMutationStore() {
        let profile = SettingsFixtures.viewerID
        var bootstrap = SettingsFixtures.accounts(owner: profile)
        bootstrap[0].name = "Bootstrap Name"
        var canonical = bootstrap
        canonical[0].name = "Saved On Server"
        canonical[0].showInAccountDropdowns = false

        AccountMutationStore.shared.syncAuthoritativeOwnerAccounts(bootstrap, viewerID: profile)
        SessionAccountsStore.shared.seed(canonical, for: profile, kind: .rest)

        let resolved = OwnerAccountMutationSync.sessionAccounts(
            profileID: profile,
            detailCache: nil
        )
        XCTAssertEqual(resolved?.first { $0.id == canonical[0].id }?.name, "Saved On Server")
        XCTAssertEqual(resolved?.first { $0.id == canonical[0].id }?.showInAccountDropdowns, false)
    }

    func testPublishAuthoritativeSnapshotReplacesMutationStore() async {
        let profile = SettingsFixtures.viewerID
        var stale = SettingsFixtures.accounts(owner: profile)
        stale[0].name = "Local Only"
        AccountMutationStore.shared.noteAccountUpdated(stale[0], allAccounts: stale)

        var canonical = stale
        canonical[0].name = "After Pull Refresh"
        OwnerAccountAuthoritativeSync.publishAuthoritativeSnapshot(
            canonical,
            profileID: profile,
            detailCache: nil
        )

        XCTAssertEqual(
            AccountMutationStore.shared.latestOwnerAccounts(for: profile)?.first?.name,
            "After Pull Refresh"
        )
        XCTAssertEqual(
            SessionAccountsStore.shared.snapshotKind(for: profile),
            .rest
        )
    }

    func testBootstrapSeedDoesNotWinWhenFollowedByAuthoritativeRest() {
        let profile = SettingsFixtures.viewerID
        var bootstrap = SettingsFixtures.accounts(owner: profile)
        bootstrap[0].name = "Thin Bootstrap"
        bootstrap[0].showInAccountDropdowns = true

        SessionAccountsStore.shared.seed(bootstrap, for: profile, kind: .dashboard)

        var canonical = bootstrap
        canonical[0].name = "Full REST"
        canonical[0].showInAccountDropdowns = false
        OwnerAccountAuthoritativeSync.publishAuthoritativeSnapshot(
            canonical,
            profileID: profile,
            detailCache: nil
        )

        let menu = OwnerAccountDropdownSupport.menuAccounts(
            profileID: profile,
            fallback: bootstrap,
            preservingSelection: nil
        )
        XCTAssertFalse(menu.contains { $0.id == canonical[0].id && $0.showInAccountDropdowns })
        XCTAssertEqual(
            SessionAccountsStore.shared.cached(for: profile)?.first?.name,
            "Full REST"
        )
    }
}