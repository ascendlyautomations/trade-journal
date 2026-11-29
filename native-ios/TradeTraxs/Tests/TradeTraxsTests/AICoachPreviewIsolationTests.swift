import XCTest
@testable import TradeTraxs

/// Regression coverage for isolated AI coach marketing preview (no journal / API).
@MainActor
final class AICoachPreviewIsolationTests: XCTestCase {
    private let freeUserID = "ai-coach-preview-free-user"

    override func setUp() {
        super.setUp()
        IosSubscriptionReleaseConfiguration.setTestOverrides(paywall: true, enforcement: true)
        PersistedEntitlementSnapshotStore.save(
            EntitlementSnapshotRecord(
                userID: freeUserID,
                traxProActive: false,
                source: "none",
                accessExpiresAt: nil,
                revokedAt: nil,
                fetchedAt: Date()
            )
        )
        AICoachLockedCoordinator.shared.resetForTesting()
        TraxsProPreviewSession.shared.endActivePreview()
    }

    override func tearDown() {
        AICoachLockedCoordinator.shared.resetForTesting()
        ProUpgradeCoordinator.shared.dismiss()
        PersistedEntitlementSnapshotStore.clear(userID: freeUserID)
        IosSubscriptionReleaseConfiguration.resetTestOverrides()
        TraxsProPreviewSession.shared.endActivePreview()
        super.tearDown()
    }

    func testSampleCatalogDoesNotUseLiveJournalIDs() {
        for coach in AICoachKind.allCases {
            let messages = AICoachSamplePreviewCatalog.messages(for: coach)
            XCTAssertEqual(messages.count, 4, "\(coach)")
            XCTAssertEqual(messages.filter { $0.role == .user }.count, 2)
            XCTAssertEqual(messages.filter { $0.role == .assistant }.count, 2)
            for attachment in messages.flatMap(\.attachments) {
                XCTAssertNil(attachment.tradeID)
            }
        }
    }

    func testSamplePreviewDoesNotActivateTraxsProPreviewSession() {
        XCTAssertFalse(TraxsProPreviewSession.shared.isAnyPreviewActive)
        AICoachLockedCoordinator.shared.presentSamplePreview(coach: .generalTrade)
        XCTAssertTrue(AICoachLockedCoordinator.shared.isSamplePreviewPresented)
        XCTAssertFalse(TraxsProPreviewSession.shared.isAnyPreviewActive)
        AICoachLockedCoordinator.shared.dismissSamplePreview()
    }

    func testLockedGateForFreeUserDoesNotMutateCoachSessionStores() {
        let profileID = ProfileID(freeUserID)
        PsychologyCoachSessionStore.shared.invalidate()
        let factsBefore = PsychologyCoachSessionStore.shared.facts

        XCTAssertTrue(AICoachAccessGate.restrictsRealCoachAccess(profileID: profileID))
        AICoachAccessGate.presentLockedGate(coach: .psychology)
        XCTAssertTrue(AICoachLockedCoordinator.shared.isLockedGatePresented)
        XCTAssertEqual(PsychologyCoachSessionStore.shared.facts, factsBefore)

        AICoachLockedCoordinator.shared.dismissLockedGate()
    }

    func testDismissSamplePreviewRequiresNoProductionRecovery() {
        let cache = DetailPresentationCache()
        let seed = ProfileTradeFixtures.samples(owner: ProfileID(freeUserID)).first
        seed.map { cache.seed($0) }

        AICoachLockedCoordinator.shared.presentSamplePreview(coach: .individualTrade)
        AICoachLockedCoordinator.shared.dismissSamplePreview()

        XCTAssertFalse(AICoachLockedCoordinator.shared.isSamplePreviewPresented)
        if let seed {
            XCTAssertNotNil(cache.trade(id: seed.id))
        }
        XCTAssertFalse(TraxsProPreviewSession.shared.isAnyPreviewActive)
    }
}