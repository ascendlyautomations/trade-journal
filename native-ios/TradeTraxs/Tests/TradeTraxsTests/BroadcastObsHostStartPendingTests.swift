import XCTest
@testable import TradeTraxs

final class BroadcastObsHostStartPendingTests: XCTestCase {
    private let roomA = RoomID("room-a")
    private let roomB = RoomID("room-b")

    func testSingleFlightRejectsWhilePendingExists() {
        let pending = BroadcastPendingObsHostStart(roomID: roomA, roomTitle: "A", generation: 1)
        XCTAssertFalse(
            BroadcastObsHostStartPendingPolicy.shouldAcceptNewStart(
                existingPending: pending,
                isEstablishing: false,
                isBusy: false
            )
        )
    }

    func testSingleFlightRejectsWhileEstablishing() {
        XCTAssertFalse(
            BroadcastObsHostStartPendingPolicy.shouldAcceptNewStart(
                existingPending: nil,
                isEstablishing: true,
                isBusy: false
            )
        )
    }

    func testGenerationGuardRecognizesActiveOperation() {
        let pending = BroadcastPendingObsHostStart(roomID: roomA, roomTitle: "A", generation: 4)
        XCTAssertTrue(BroadcastObsHostStartPendingPolicy.isOperationActive(pending: pending, generation: 4))
        XCTAssertFalse(BroadcastObsHostStartPendingPolicy.isOperationActive(pending: pending, generation: 5))
    }

    @MainActor
    func testBeginPendingObsHostStartIsSingleFlightOnCoordinator() {
        let coordinator = RoomBroadcastCoordinator.shared
        coordinator.invalidateObsHostStartOperation()
        let first = coordinator.beginPendingObsHostStart(roomID: roomA, roomTitle: "Room A")
        XCTAssertNotNil(first)
        XCTAssertTrue(coordinator.isPendingObsHostStart(for: roomA))
        let duplicate = coordinator.beginPendingObsHostStart(roomID: roomB, roomTitle: "Room B")
        XCTAssertNil(duplicate)
        XCTAssertEqual(
            coordinator.beginPendingObsHostStart(roomID: roomA, roomTitle: "Room A"),
            first
        )
        coordinator.invalidateObsHostStartOperation()
    }
}