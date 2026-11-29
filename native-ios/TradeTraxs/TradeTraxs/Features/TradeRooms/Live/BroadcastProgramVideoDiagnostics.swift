import Foundation
import OSLog

/// Structured viewer program-video diagnostics (all broadcast sources).
enum BroadcastProgramVideoDiagnostics {
    private static let logger = Logger(subsystem: AppLog.subsystem, category: "broadcast-program-video")

    static func log(
        _ step: String,
        roomID: RoomID? = nil,
        detail: String? = nil
    ) {
        var parts = ["[ProgramVideo]", "step=\(step)"]
        if let roomID { parts.append("room=\(roomID.rawValue)") }
        if let detail, !detail.isEmpty { parts.append(detail) }
        let line = parts.joined(separator: " ")
        #if DEBUG
        print(line)
        #endif
        logger.info("\(line, privacy: .public)")
    }

    @MainActor
    static func logPresentationSnapshot(_ label: String, roomID: RoomID? = nil) {
        let broadcast = RoomBroadcastCoordinator.shared
        log(
            label,
            roomID: roomID,
            detail: broadcast.recoverySnapshot(for: roomID)
        )
        #if DEBUG
        TradeRoomObsPlayerDiagnostics.logPresentationSnapshot(label, roomID: roomID)
        #endif
    }
}