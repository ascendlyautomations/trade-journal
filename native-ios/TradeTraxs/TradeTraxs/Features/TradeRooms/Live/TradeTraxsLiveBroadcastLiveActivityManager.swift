import ActivityKit
import Foundation
import OSLog

@MainActor
final class TradeTraxsLiveBroadcastLiveActivityManager {
    static let shared = TradeTraxsLiveBroadcastLiveActivityManager()

    private var currentActivity: Activity<TradeTraxsLiveBroadcastActivityAttributes>?
    private var boundSessionEpoch: UInt64?
    private var lastPublishedContent: TradeTraxsLiveBroadcastActivityAttributes.ContentState?

    /// Secondary freshness while the app is suspended (not a substitute for authoritative end).
    private static let activityStaleInterval: TimeInterval = 45 * 60

    private init() {}

    func isActive(sessionEpoch: UInt64) -> Bool {
        boundSessionEpoch == sessionEpoch && currentActivity != nil
    }

    var isSupported: Bool {
        ActivityAuthorizationInfo().areActivitiesEnabled
    }

    func start(
        tradeRoomName: String,
        roomID: String,
        sessionEpoch: UInt64,
        content: TradeTraxsLiveBroadcastActivityAttributes.ContentState
    ) {
        guard isSupported else { return }
        endActivities(withSessionEpochs: Activity<TradeTraxsLiveBroadcastActivityAttributes>.activities.map {
            $0.attributes.sessionEpoch
        })

        let attributes = TradeTraxsLiveBroadcastActivityAttributes(
            tradeRoomName: tradeRoomName,
            roomID: roomID,
            sessionEpoch: sessionEpoch
        )

        do {
            let activity = try Activity.request(
                attributes: attributes,
                content: contentUpdate(content),
                pushType: nil
            )
            currentActivity = activity
            boundSessionEpoch = sessionEpoch
            lastPublishedContent = content
            AppLog.application.info("Live Activity started for livestream epoch=\(sessionEpoch)")
        } catch {
            AppLog.application.error("Livestream Live Activity start failed: \(error.localizedDescription)")
        }
    }

    /// Keeps a single Live Activity per ``sessionEpoch``; ends when participation or broadcast ends.
    func sync(
        tradeRoomName: String,
        roomID: String,
        sessionEpoch: UInt64,
        content: TradeTraxsLiveBroadcastActivityAttributes.ContentState,
        participating: Bool,
        broadcastConfirmedLive: Bool,
        allowNewActivity: Bool
    ) {
        guard isSupported else { return }

        if BroadcastLiveActivityReconciliation.shouldEndLiveActivity(
            participating: participating,
            broadcastConfirmedLive: broadcastConfirmedLive
        ) {
            end(sessionEpoch: sessionEpoch)
            return
        }

        if boundSessionEpoch == sessionEpoch, currentActivity != nil {
            publishUpdate(sessionEpoch: sessionEpoch, content: content)
            return
        }

        guard allowNewActivity else { return }
        start(
            tradeRoomName: tradeRoomName,
            roomID: roomID,
            sessionEpoch: sessionEpoch,
            content: content
        )
    }

    func update(sessionEpoch: UInt64, content: TradeTraxsLiveBroadcastActivityAttributes.ContentState) {
        publishUpdate(sessionEpoch: sessionEpoch, content: content)
    }

    private func publishUpdate(
        sessionEpoch: UInt64,
        content: TradeTraxsLiveBroadcastActivityAttributes.ContentState
    ) {
        guard isSupported else { return }
        guard boundSessionEpoch == sessionEpoch, let activity = currentActivity else { return }
        if lastPublishedContent == content { return }
        lastPublishedContent = content
        Task {
            await activity.update(contentUpdate(content))
        }
    }

    /// Ends activities for ``sessionEpoch``; nil ends all broadcast activities immediately.
    func end(sessionEpoch: UInt64?) {
        guard isSupported else { return }
        if let sessionEpoch {
            endActivities(withSessionEpochs: [sessionEpoch])
            return
        }
        endAllImmediately()
    }

    /// Force-end every broadcast activity (logout / orphan sweep).
    func endAllParticipatingActivitiesImmediately() {
        guard isSupported else { return }
        endAllImmediately()
    }

    func reconcileAfterForeground(
        sessionEpoch: UInt64?,
        content: TradeTraxsLiveBroadcastActivityAttributes.ContentState?,
        tradeRoomName: String?,
        roomID: String?,
        participating: Bool,
        broadcastConfirmedLive: Bool,
        allowNewActivity: Bool
    ) {
        guard isSupported else { return }
        reconcileOrphanedActivities(keepingSessionEpoch: participating ? sessionEpoch : nil)
        guard let sessionEpoch, let content, let tradeRoomName, let roomID else {
            endAllImmediately()
            return
        }
        sync(
            tradeRoomName: tradeRoomName,
            roomID: roomID,
            sessionEpoch: sessionEpoch,
            content: content,
            participating: participating,
            broadcastConfirmedLive: broadcastConfirmedLive,
            allowNewActivity: allowNewActivity
        )
    }

    /// Dismisses system activities that do not belong to the current viewer session.
    func reconcileOrphanedActivities(keepingSessionEpoch: UInt64?) {
        guard isSupported else { return }
        let systemEpochs = Activity<TradeTraxsLiveBroadcastActivityAttributes>.activities.map {
            $0.attributes.sessionEpoch
        }
        let orphaned = BroadcastLiveActivityReconciliation.orphanedActivitySessionEpochs(
            activeSystemEpochs: systemEpochs,
            keepingSessionEpoch: keepingSessionEpoch
        )
        if !orphaned.isEmpty {
            endActivities(withSessionEpochs: orphaned)
        }
        if let keepingSessionEpoch {
            if boundSessionEpoch != keepingSessionEpoch {
                currentActivity = nil
                boundSessionEpoch = nil
                lastPublishedContent = nil
            }
        } else if !systemEpochs.isEmpty {
            currentActivity = nil
            boundSessionEpoch = nil
            lastPublishedContent = nil
        }
    }

    private func contentUpdate(
        _ content: TradeTraxsLiveBroadcastActivityAttributes.ContentState
    ) -> ActivityContent<TradeTraxsLiveBroadcastActivityAttributes.ContentState> {
        .init(
            state: content,
            staleDate: Date().addingTimeInterval(Self.activityStaleInterval)
        )
    }

    private func endActivities(withSessionEpochs epochs: [UInt64]) {
        let epochSet = Set(epochs)
        guard !epochSet.isEmpty else { return }
        for activity in Activity<TradeTraxsLiveBroadcastActivityAttributes>.activities {
            guard epochSet.contains(activity.attributes.sessionEpoch) else { continue }
            Task {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
        }
        if let boundSessionEpoch, epochSet.contains(boundSessionEpoch) {
            currentActivity = nil
            self.boundSessionEpoch = nil
            lastPublishedContent = nil
        }
    }

    private func endAllImmediately() {
        for activity in Activity<TradeTraxsLiveBroadcastActivityAttributes>.activities {
            Task {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
        }
        currentActivity = nil
        boundSessionEpoch = nil
        lastPublishedContent = nil
    }
}