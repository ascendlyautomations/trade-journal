import XCTest
@testable import TradeTraxs

/// Regression for OBS `livePublic` → `TradeRoomObsBroadcastManagementSheet` host `watch()` (viewer intent).
final class LiveRealtimeSessionObsHostPublicWatchContinuationTests: XCTestCase {
    private let roomID = RoomID("room-obs-live")
    private let otherRoomID = RoomID("room-other")
    private let ownerID = "owner-user-id"

    private func runtimeLogContinuationInput(
        manageSheetOpen: Bool = true
    ) -> (
        viewerRoomID: RoomID,
        obsHostContextRoomID: RoomID?,
        obsPhase: LiveRealtimeSessionConflictPolicy.ObsHostPhase,
        viewerUserId: String?,
        broadcasterUserId: String?,
        obsHostBarRoomID: RoomID?,
        obsManagePresentationRoomID: RoomID?,
        isObsHostLivePublicWatch: Bool
    ) {
        (
            viewerRoomID: roomID,
            obsHostContextRoomID: roomID,
            obsPhase: .livePublic,
            viewerUserId: ownerID,
            broadcasterUserId: ownerID,
            obsHostBarRoomID: roomID,
            obsManagePresentationRoomID: manageSheetOpen ? roomID : nil,
            isObsHostLivePublicWatch: true
        )
    }

    func testVerifiedObsOwnerPublicWatchContinuationMatchesRuntimeSequence() {
        let input = runtimeLogContinuationInput()
        XCTAssertTrue(
            LiveRealtimeSessionConflictPolicy.isVerifiedObsOwnerPublicWatchContinuation(
                viewerRoomID: input.viewerRoomID,
                obsHostContextRoomID: input.obsHostContextRoomID,
                obsPhase: input.obsPhase,
                viewerUserId: input.viewerUserId,
                broadcasterUserId: input.broadcasterUserId,
                obsHostBarRoomID: input.obsHostBarRoomID,
                obsManagePresentationRoomID: input.obsManagePresentationRoomID,
                isObsHostLivePublicWatch: input.isObsHostLivePublicWatch
            )
        )

        let conflict = LiveRealtimeSessionConflictPolicy.conflictsWithActiveSession(
            intent: .streamViewer(roomID: roomID),
            active: .streamHost(roomID: roomID),
            obsOwnerPublicWatchContinuation: true
        )
        XCTAssertFalse(conflict)
    }

    func testConflictRemainsForDifferentRoomHostOccupancy() {
        XCTAssertFalse(
            LiveRealtimeSessionConflictPolicy.isVerifiedObsOwnerPublicWatchContinuation(
                viewerRoomID: roomID,
                obsHostContextRoomID: otherRoomID,
                obsPhase: .livePublic,
                viewerUserId: ownerID,
                broadcasterUserId: ownerID,
                obsHostBarRoomID: otherRoomID,
                obsManagePresentationRoomID: otherRoomID,
                isObsHostLivePublicWatch: true
            )
        )

        let conflict = LiveRealtimeSessionConflictPolicy.conflictsWithActiveSession(
            intent: .streamViewer(roomID: roomID),
            active: .streamHost(roomID: otherRoomID),
            obsOwnerPublicWatchContinuation: false
        )
        XCTAssertTrue(conflict)
    }

    func testConflictRemainsWhenNotVerifiedOwner() {
        XCTAssertFalse(
            LiveRealtimeSessionConflictPolicy.isVerifiedObsOwnerPublicWatchContinuation(
                viewerRoomID: roomID,
                obsHostContextRoomID: roomID,
                obsPhase: .livePublic,
                viewerUserId: ownerID,
                broadcasterUserId: "someone-else",
                obsHostBarRoomID: roomID,
                obsManagePresentationRoomID: roomID,
                isObsHostLivePublicWatch: true
            )
        )

        let conflict = LiveRealtimeSessionConflictPolicy.conflictsWithActiveSession(
            intent: .streamViewer(roomID: roomID),
            active: .streamHost(roomID: roomID),
            obsOwnerPublicWatchContinuation: false
        )
        XCTAssertTrue(conflict)
    }

    func testConflictRemainsForSameRoomVoiceVsViewer() {
        let conflict = LiveRealtimeSessionConflictPolicy.conflictsWithActiveSession(
            intent: .streamViewer(roomID: roomID),
            active: .voice(roomID: roomID),
            obsOwnerPublicWatchContinuation: false
        )
        XCTAssertTrue(conflict)
    }

    func testPreparingPhaseDoesNotQualifyAsPublicWatchContinuation() {
        XCTAssertFalse(
            LiveRealtimeSessionConflictPolicy.isVerifiedObsOwnerPublicWatchContinuation(
                viewerRoomID: roomID,
                obsHostContextRoomID: roomID,
                obsPhase: .preparing,
                viewerUserId: ownerID,
                broadcasterUserId: ownerID,
                obsHostBarRoomID: roomID,
                obsManagePresentationRoomID: roomID,
                isObsHostLivePublicWatch: true
            )
        )
    }
}