import Foundation
import LiveKit
import OSLog

/// Traces OBS host program video: prep preview → `livePublic` → viewer watch → UI surfaces.
enum TradeRoomObsPlayerDiagnostics {
    private static let logger = Logger(subsystem: AppLog.subsystem, category: "obs-player")

    /// Always-on recovery audit trail (attempts, cancel, outcome).
    static func logRecovery(
        _ step: String,
        roomID: RoomID? = nil,
        detail: String? = nil
    ) {
        var parts = ["[OBSPlayer]", "step=\(step)"]
        if let roomID { parts.append("room=\(roomID.rawValue)") }
        if let detail, !detail.isEmpty { parts.append(detail) }
        let line = parts.joined(separator: " ")
        #if DEBUG
        print(line)
        #endif
        logger.info("\(line, privacy: .public)")
    }

    @MainActor
    static func logRecoveryPresentationSnapshot(_ label: String, roomID: RoomID? = nil) {
        let broadcast = RoomBroadcastCoordinator.shared
        logRecovery(
            label,
            roomID: roomID,
            detail: """
            watching=\(broadcast.isWatching) pres=\(broadcast.viewerPresentation) manageSheet=\(broadcast.isObsManageStreamPresented) \
            hasDisplayable=\(broadcast.hasDisplayableProgramVideo) track=\(broadcast.videoTrack != nil) \
            rev=\(broadcast.programVideoTrackRevision) surface=\(broadcast.programVideoSurface)
            """
        )
        #if DEBUG
        logPresentationSnapshot(label, roomID: roomID)
        #endif
    }

    #if DEBUG
    static func log(
        _ step: String,
        roomID: RoomID? = nil,
        detail: String? = nil
    ) {
        var parts = ["[OBSPlayer]", "step=\(step)"]
        if let roomID { parts.append("room=\(roomID.rawValue)") }
        if let detail, !detail.isEmpty { parts.append(detail) }
        print(parts.joined(separator: " "))
    }

    @MainActor
    static func logPresentationSnapshot(_ label: String, roomID: RoomID? = nil) {
        let obs = TradeRoomObsBroadcastController.shared
        let broadcast = RoomBroadcastCoordinator.shared
        let expandedTrack = broadcast.videoTrackForExpandedViewer != nil
        let miniTrack = broadcast.videoTrackForMiniPlayer != nil
        let previewTrack = broadcast.obsHostPreviewVideoTrack != nil
        log(
            label,
            roomID: roomID,
            detail: """
            obsPhase=\(obs.phase) watching=\(broadcast.isWatching) busy=\(broadcast.isBusy) \
            viewerPres=\(broadcast.viewerPresentation) manageSheet=\(broadcast.isObsManageStreamPresented) \
            conn=\(broadcast.connectionState) previewConn=\(broadcast.obsHostPreviewConnectionState) \
            programTrack=\(broadcast.videoTrack != nil) expandedTrack=\(expandedTrack) miniTrack=\(miniTrack) \
            previewTrack=\(previewTrack) pubSid=\(broadcast.programVideoTrackRevision) \
            hasDisplayable=\(broadcast.hasDisplayableProgramVideo) surface=\(broadcast.programVideoSurface) \
            surfaceEpoch=\(broadcast.programVideoSurfaceEpoch) renderedEpoch=\(broadcast.debugProgramVideoRenderedSurfaceEpoch.map(String.init) ?? "nil")
            """
        )
    }
    #endif
}