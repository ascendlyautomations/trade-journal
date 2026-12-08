import Foundation

/// Pure rules for broadcast Live Activity participation (unit-testable without ActivityKit).
enum BroadcastLiveActivityReconciliation {
    /// Viewer should keep a Live Activity visible (possibly without the LIVE badge).
    static func viewerShouldRetainLiveActivity(
        hasWatchSession: Bool,
        isWatching: Bool,
        hasConnectionLossRecoveryNotice: Bool,
        connectionIsRecovering: Bool
    ) -> Bool {
        guard hasWatchSession else { return false }
        if isWatching { return true }
        if hasConnectionLossRecoveryNotice { return true }
        return connectionIsRecovering
    }

    /// LIVE badge on the activity — not tied to video track presence.
    static func shouldShowLiveBadge(
        broadcastStatusLive: Bool,
        isWatching: Bool,
        connectionConnected: Bool
    ) -> Bool {
        broadcastStatusLive && isWatching && connectionConnected
    }

    /// End the activity immediately (confirmed session end or viewer no longer participating).
    static func shouldEndLiveActivity(
        participating: Bool,
        broadcastConfirmedLive: Bool
    ) -> Bool {
        if !participating { return true }
        return !broadcastConfirmedLive
    }

    /// Epochs to dismiss when reconciling orphans (all when `keepingSessionEpoch` is nil).
    static func orphanedActivitySessionEpochs(
        activeSystemEpochs: [UInt64],
        keepingSessionEpoch: UInt64?
    ) -> [UInt64] {
        guard let keepingSessionEpoch else { return activeSystemEpochs }
        return activeSystemEpochs.filter { $0 != keepingSessionEpoch }
    }
}