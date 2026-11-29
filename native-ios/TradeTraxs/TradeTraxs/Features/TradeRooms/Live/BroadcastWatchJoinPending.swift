import Foundation

struct BroadcastPendingWatchJoin: Equatable, Sendable {
    var roomID: RoomID
    var roomTitle: String
    var generation: UInt64
}

enum BroadcastWatchJoinPendingPolicy {
    /// Whether a new navigation join may start (single-flight before ``watchSession`` / ``isBusy``).
    static func shouldAcceptNewJoin(
        existingPending: BroadcastPendingWatchJoin?,
        isBusy: Bool
    ) -> Bool {
        guard existingPending == nil else { return false }
        guard !isBusy else { return false }
        return true
    }

    static func isOperationActive(
        pending: BroadcastPendingWatchJoin?,
        generation: UInt64
    ) -> Bool {
        pending?.generation == generation
    }

    /// Session switch tears down the prior watch/voice session without cancelling the in-flight target join.
    static func shouldClearPendingOnVoluntaryLeave(isSessionSwitching: Bool) -> Bool {
        !isSessionSwitching
    }
}