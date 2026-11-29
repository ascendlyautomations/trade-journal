import LiveKit
import XCTest
@testable import TradeTraxs

final class BroadcastWatchJoinPendingTests: XCTestCase {
    private let roomA = RoomID("room-a")
    private let roomB = RoomID("room-b")

    func testSingleFlightRejectsWhilePendingExists() {
        let pending = BroadcastPendingWatchJoin(roomID: roomA, roomTitle: "A", generation: 1)
        XCTAssertFalse(
            BroadcastWatchJoinPendingPolicy.shouldAcceptNewJoin(existingPending: pending, isBusy: false)
        )
    }

    func testSingleFlightRejectsWhileBusy() {
        XCTAssertFalse(
            BroadcastWatchJoinPendingPolicy.shouldAcceptNewJoin(existingPending: nil, isBusy: true)
        )
    }

    func testSingleFlightAcceptsWhenIdle() {
        XCTAssertTrue(
            BroadcastWatchJoinPendingPolicy.shouldAcceptNewJoin(existingPending: nil, isBusy: false)
        )
    }

    func testGenerationGuardRecognizesActiveOperation() {
        let pending = BroadcastPendingWatchJoin(roomID: roomA, roomTitle: "A", generation: 7)
        XCTAssertTrue(BroadcastWatchJoinPendingPolicy.isOperationActive(pending: pending, generation: 7))
        XCTAssertFalse(BroadcastWatchJoinPendingPolicy.isOperationActive(pending: pending, generation: 8))
        XCTAssertFalse(BroadcastWatchJoinPendingPolicy.isOperationActive(pending: nil, generation: 7))
    }

    func testSessionSwitchPreservesPendingJoin() {
        XCTAssertFalse(
            BroadcastWatchJoinPendingPolicy.shouldClearPendingOnVoluntaryLeave(isSessionSwitching: true)
        )
        XCTAssertTrue(
            BroadcastWatchJoinPendingPolicy.shouldClearPendingOnVoluntaryLeave(isSessionSwitching: false)
        )
    }

    func testBroadcastBarVisibleWhilePendingBeforeSession() {
        XCTAssertTrue(
            BroadcastChromeVisibility.shouldShowBar(
                isPendingJoin: true,
                isWatching: false,
                connectionState: .disconnected,
                isBusy: false,
                hasWatchSession: false
            )
        )
    }

    func testStaleGenerationAfterInvalidationDoesNotMatch() {
        var generation: UInt64 = 0
        generation &+= 1
        let joinGeneration = generation
        var pending = BroadcastPendingWatchJoin(roomID: roomA, roomTitle: "A", generation: joinGeneration)
        XCTAssertTrue(
            BroadcastWatchJoinPendingPolicy.isOperationActive(pending: pending, generation: joinGeneration)
        )
        generation &+= 1
        pending = BroadcastPendingWatchJoin(roomID: roomB, roomTitle: "B", generation: generation)
        XCTAssertFalse(
            BroadcastWatchJoinPendingPolicy.isOperationActive(pending: pending, generation: joinGeneration)
        )
    }

    @MainActor
    func testResumeExistingPendingForSameRoom() {
        let coordinator = RoomBroadcastCoordinator.shared
        coordinator.invalidateWatchJoinOperation()
        guard let generation = coordinator.beginPendingWatchJoin(roomID: roomA, roomTitle: "A") else {
            XCTFail("expected pending")
            return
        }
        XCTAssertEqual(coordinator.pendingWatchJoin?.generation, generation)
        XCTAssertNil(coordinator.beginPendingWatchJoin(roomID: roomA, roomTitle: "A"))
        XCTAssertTrue(coordinator.isWatchJoinOperationActive(generation))
        coordinator.invalidateWatchJoinOperation()
    }

    @MainActor
    func testBeginPendingWatchJoinIsSingleFlightOnCoordinator() {
        let coordinator = RoomBroadcastCoordinator.shared
        let first = coordinator.beginPendingWatchJoin(roomID: roomA, roomTitle: "Room A")
        XCTAssertNotNil(first)
        XCTAssertTrue(coordinator.isPendingWatchJoin(for: roomA))
        let duplicate = coordinator.beginPendingWatchJoin(roomID: roomB, roomTitle: "Room B")
        XCTAssertNil(duplicate)
        XCTAssertTrue(coordinator.isPendingWatchJoin(for: roomA))
        coordinator.invalidateWatchJoinOperation()
        XCTAssertFalse(coordinator.isPendingWatchJoinAny)
        let next = coordinator.beginPendingWatchJoin(roomID: roomB, roomTitle: "Room B")
        XCTAssertNotNil(next)
        coordinator.invalidateWatchJoinOperation()
    }

    @MainActor
    func testCancelledOperationGenerationIsInactiveAfterInvalidate() {
        let coordinator = RoomBroadcastCoordinator.shared
        guard let generation = coordinator.beginPendingWatchJoin(roomID: roomA, roomTitle: "A") else {
            XCTFail("expected pending join")
            return
        }
        XCTAssertTrue(coordinator.isWatchJoinOperationActive(generation))
        coordinator.invalidateWatchJoinOperation()
        XCTAssertFalse(coordinator.isWatchJoinOperationActive(generation))
    }
}