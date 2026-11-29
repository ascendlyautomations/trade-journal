import Foundation

/// Pure conflict / continuation rules for ``LiveRealtimeSessionGuard`` (unit-testable).
nonisolated enum LiveRealtimeSessionConflictPolicy {
    enum ObsHostPhase: Equatable, Sendable {
        case idle
        case preparing
        case livePublic
    }

    /// Called from ``TradeRoomObsBroadcastManagementSheet`` when `phase` becomes `livePublic`
    /// and invokes ``RoomBroadcastCoordinator/watch(roomID:roomTitle:)`` for the host program surface.
    static func isVerifiedObsOwnerPublicWatchContinuation(
        viewerRoomID: RoomID,
        obsHostContextRoomID: RoomID?,
        obsPhase: ObsHostPhase,
        viewerUserId: String?,
        broadcasterUserId: String?,
        obsHostBarRoomID: RoomID?,
        obsManagePresentationRoomID: RoomID?,
        isObsHostLivePublicWatch: Bool
    ) -> Bool {
        guard obsPhase == .livePublic else { return false }
        guard obsHostContextRoomID == viewerRoomID else { return false }

        let viewer = normalizedUserId(viewerUserId)
        let broadcaster = normalizedUserId(broadcasterUserId)
        guard let viewer, let broadcaster, viewer == broadcaster else { return false }

        let manageRoom = obsManagePresentationRoomID
        let chromeRoom = obsHostBarRoomID ?? manageRoom
        guard chromeRoom == viewerRoomID else { return false }

        let hostLiveChrome = isObsHostLivePublicWatch
            || (manageRoom == viewerRoomID)
        guard hostLiveChrome else { return false }

        return true
    }

    static func conflictsWithActiveSession(
        intent: LiveRealtimeSessionIntent,
        active: LiveRealtimeSessionIntent,
        obsOwnerPublicWatchContinuation: Bool
    ) -> Bool {
        if obsOwnerPublicWatchContinuation,
           case (.streamViewer(let viewerRoom), .streamHost(let hostRoom)) = (intent, active),
           viewerRoom == hostRoom
        {
            return false
        }

        switch (intent, active) {
        case (.voice(let a), .voice(let b)):
            return a != b
        case (.streamViewer(let a), .streamViewer(let b)):
            return a != b
        case (.streamHost(let a), .streamHost(let b)):
            return a != b
        default:
            return true
        }
    }

    private static func normalizedUserId(_ raw: String?) -> String? {
        let trimmed = raw?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return trimmed.isEmpty ? nil : trimmed
    }
}