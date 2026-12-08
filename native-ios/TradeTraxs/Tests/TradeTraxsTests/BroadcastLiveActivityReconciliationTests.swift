import XCTest
@testable import TradeTraxs

final class BroadcastLiveActivityReconciliationTests: XCTestCase {
    func testViewerRetainsActivityWhileMiniPlayerOrBackgroundListening() {
        XCTAssertTrue(
            BroadcastLiveActivityReconciliation.viewerShouldRetainLiveActivity(
                hasWatchSession: true,
                isWatching: true,
                hasConnectionLossRecoveryNotice: false,
                connectionIsRecovering: false
            )
        )
    }

    func testConnectionLossNoticeRetainsActivityWithoutWatching() {
        XCTAssertTrue(
            BroadcastLiveActivityReconciliation.viewerShouldRetainLiveActivity(
                hasWatchSession: true,
                isWatching: false,
                hasConnectionLossRecoveryNotice: true,
                connectionIsRecovering: false
            )
        )
    }

    func testReconnectingRetainsActivity() {
        XCTAssertTrue(
            BroadcastLiveActivityReconciliation.viewerShouldRetainLiveActivity(
                hasWatchSession: true,
                isWatching: false,
                hasConnectionLossRecoveryNotice: false,
                connectionIsRecovering: true
            )
        )
    }

    func testAbandonedSessionDoesNotRetainActivity() {
        XCTAssertFalse(
            BroadcastLiveActivityReconciliation.viewerShouldRetainLiveActivity(
                hasWatchSession: true,
                isWatching: false,
                hasConnectionLossRecoveryNotice: false,
                connectionIsRecovering: false
            )
        )
    }

    func testLiveBadgeRequiresConnectedWatch() {
        XCTAssertTrue(
            BroadcastLiveActivityReconciliation.shouldShowLiveBadge(
                broadcastStatusLive: true,
                isWatching: true,
                connectionConnected: true
            )
        )
        XCTAssertFalse(
            BroadcastLiveActivityReconciliation.shouldShowLiveBadge(
                broadcastStatusLive: true,
                isWatching: false,
                connectionConnected: false
            )
        )
        XCTAssertFalse(
            BroadcastLiveActivityReconciliation.shouldShowLiveBadge(
                broadcastStatusLive: true,
                isWatching: true,
                connectionConnected: false
            )
        )
    }

    func testVideoInterruptionDoesNotImplyBroadcastEnded() {
        XCTAssertFalse(
            BroadcastLiveActivityReconciliation.shouldEndLiveActivity(
                participating: true,
                broadcastConfirmedLive: true
            )
        )
    }

    func testEndWhenNotParticipating() {
        XCTAssertTrue(
            BroadcastLiveActivityReconciliation.shouldEndLiveActivity(
                participating: false,
                broadcastConfirmedLive: true
            )
        )
    }

    func testEndWhenBroadcastConfirmedEnded() {
        XCTAssertTrue(
            BroadcastLiveActivityReconciliation.shouldEndLiveActivity(
                participating: true,
                broadcastConfirmedLive: false
            )
        )
    }

    func testRetainWhileParticipatingAndBroadcastLive() {
        XCTAssertFalse(
            BroadcastLiveActivityReconciliation.shouldEndLiveActivity(
                participating: true,
                broadcastConfirmedLive: true
            )
        )
    }

    func testOrphanSweepKeepsCurrentEpochOnly() {
        let orphaned = BroadcastLiveActivityReconciliation.orphanedActivitySessionEpochs(
            activeSystemEpochs: [1, 2, 3],
            keepingSessionEpoch: 2
        )
        XCTAssertEqual(Set(orphaned), [1, 3])
    }

    func testOrphanSweepWithoutSessionEndsAll() {
        let orphaned = BroadcastLiveActivityReconciliation.orphanedActivitySessionEpochs(
            activeSystemEpochs: [4, 5],
            keepingSessionEpoch: nil
        )
        XCTAssertEqual(Set(orphaned), [4, 5])
    }

    func testOldEpochCleanupDoesNotRemoveNewerEpoch() {
        let orphaned = BroadcastLiveActivityReconciliation.orphanedActivitySessionEpochs(
            activeSystemEpochs: [10],
            keepingSessionEpoch: 10
        )
        XCTAssertTrue(orphaned.isEmpty)
    }
}