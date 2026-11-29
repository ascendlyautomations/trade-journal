import Foundation

struct BroadcastPendingObsHostStart: Equatable, Sendable {
    var roomID: RoomID
    var roomTitle: String
    var generation: UInt64
}

enum BroadcastObsHostStartPendingPolicy {
    /// Whether a new OBS prep navigation may start (single-flight before credentials / session).
    static func shouldAcceptNewStart(
        existingPending: BroadcastPendingObsHostStart?,
        isEstablishing: Bool,
        isBusy: Bool
    ) -> Bool {
        guard existingPending == nil else { return false }
        guard !isEstablishing else { return false }
        guard !isBusy else { return false }
        return true
    }

    static func isOperationActive(
        pending: BroadcastPendingObsHostStart?,
        generation: UInt64
    ) -> Bool {
        pending?.generation == generation
    }
}