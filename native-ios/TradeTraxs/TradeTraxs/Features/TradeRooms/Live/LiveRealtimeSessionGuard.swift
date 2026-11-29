import Foundation
import LiveKit

/// A user-initiated connection to voice, stream viewing, or stream hosting.
enum LiveRealtimeSessionIntent: Hashable, Sendable {
    case voice(roomID: RoomID)
    case streamViewer(roomID: RoomID)
    case streamHost(roomID: RoomID)
}

struct LiveRealtimeSessionSwitchPrompt: Equatable, Sendable {
    var title: String
    var message: String
    var endsActiveBroadcast: Bool
}

/// Single active voice or stream occupancy across TradeTraxs.
@MainActor
enum LiveRealtimeSessionGuard {
    static func requiresLeaveConfirmation(for intent: LiveRealtimeSessionIntent) -> Bool {
        if isReopeningSameSession(intent) {
            #if DEBUG
            let reason: String = {
                if case .streamViewer = intent,
                   verifiedObsOwnerPublicWatchContinuation(for: intent)
                {
                    return "obsOwnerPublicWatchContinuation"
                }
                return "reopenSameSession"
            }()
            logSessionDecision(intent: intent, active: activeOccupancy(), requiresPrompt: false, reason: reason)
            #endif
            return false
        }
        guard let active = activeOccupancy() else {
            #if DEBUG
            logSessionDecision(intent: intent, active: nil, requiresPrompt: false, reason: "noActiveOccupancy")
            #endif
            return false
        }
        let requires = conflictsWithActiveSession(intent: intent, active: active)
        #if DEBUG
        logSessionDecision(
            intent: intent,
            active: active,
            requiresPrompt: requires,
            reason: requires ? "occupancyConflict" : "sameSessionKindAndRoom"
        )
        #endif
        return requires
    }

    private static func conflictsWithActiveSession(
        intent: LiveRealtimeSessionIntent,
        active: LiveRealtimeSessionIntent
    ) -> Bool {
        let obsContinuation = verifiedObsOwnerPublicWatchContinuation(for: intent)
        return LiveRealtimeSessionConflictPolicy.conflictsWithActiveSession(
            intent: intent,
            active: active,
            obsOwnerPublicWatchContinuation: obsContinuation
        )
    }

    /// Host attach live program watch (manage sheet) after OBS `livePublic` — not a competing session.
    private static func verifiedObsOwnerPublicWatchContinuation(
        for intent: LiveRealtimeSessionIntent
    ) -> Bool {
        guard case .streamViewer(let viewerRoomID) = intent else { return false }
        let obs = TradeRoomObsBroadcastController.shared
        let broadcast = RoomBroadcastCoordinator.shared
        let phase: LiveRealtimeSessionConflictPolicy.ObsHostPhase = {
            switch obs.phase {
            case .idle: return .idle
            case .preparing: return .preparing
            case .livePublic: return .livePublic
            }
        }()
        return LiveRealtimeSessionConflictPolicy.isVerifiedObsOwnerPublicWatchContinuation(
            viewerRoomID: viewerRoomID,
            obsHostContextRoomID: obs.hostContextRoomID,
            obsPhase: phase,
            viewerUserId: obs.viewerUserId,
            broadcasterUserId: obs.broadcasterUserId,
            obsHostBarRoomID: broadcast.obsHostBarSession?.roomID,
            obsManagePresentationRoomID: broadcast.obsManageStreamPresentation?.roomID,
            isObsHostLivePublicWatch: broadcast.isObsHostLivePublicWatch
        )
    }

    #if DEBUG
    /// Full coordinator snapshot immediately before presenting Leave & Join.
    static func logPendingSwitchConfirmation(requested intent: LiveRealtimeSessionIntent) {
        let active = activeOccupancy()
        let obs = TradeRoomObsBroadcastController.shared
        let broadcast = RoomBroadcastCoordinator.shared
        let voice = RoomLiveVoiceCoordinator.shared
        let conflict = active.map { conflictsWithActiveSession(intent: intent, active: $0) } ?? false
        let reopen = isReopeningSameSession(intent)
        let reason: String = {
            if reopen { return "reopenSameSession" }
            guard let active else { return "noActiveOccupancy" }
            if conflict { return "occupancyConflict" }
            return "sameSessionKindAndRoom"
        }()
        print(
            """
            [LiveRealtimeSession] presentLeaveConfirmation \
            requested=\(sessionIntentLabel(intent)) \
            active=\(active.map(sessionIntentLabel) ?? "none") \
            conflict=\(conflict) reason=\(reason) \
            voice={session=\(voice.session.map { sessionIntentLabel(.voice(roomID: $0.roomID)) } ?? "nil") \
            engaged=\(voice.session.map { voice.isEngagedInVoice(for: $0.roomID) } ?? false) \
            joining=\(voice.isJoining) leaving=\(voice.isLeaving) \
            conn=\(voice.connectionState)} \
            viewer={watching=\(broadcast.isWatching) busy=\(broadcast.isBusy) \
            conn=\(broadcast.connectionState) \
            watchRoom=\(broadcast.watchSession?.roomID.rawValue ?? "nil") \
            miniPlayer=\(broadcast.showsFloatingMiniPlayer)} \
            obsHost={phase=\(obs.phase) hostCtx=\(obs.hostContextRoomID?.rawValue ?? "nil") \
            ensuring=\(obs.isEnsuringPrivateObsSession) \
            establishing=\(obs.hostContextRoomID.map { obs.isEstablishingPrivateObsSession(for: $0) } ?? false) \
            sessionId=\(obs.broadcastSessionId ?? "nil") \
            previewConn=\(broadcast.obsHostPreviewConnectionState)} \
            chrome={obsLivePublicWatch=\(broadcast.isObsHostLivePublicWatch) \
            manageSheet=\(broadcast.isObsManageStreamPresented)} \
            reopenSame=\(reopen)
            """
        )
    }

    private static func sessionIntentLabel(_ intent: LiveRealtimeSessionIntent) -> String {
        switch intent {
        case .voice(let id): return "voice:\(id.rawValue)"
        case .streamViewer(let id): return "viewer:\(id.rawValue)"
        case .streamHost(let id): return "host:\(id.rawValue)"
        }
    }

    private static func logSessionDecision(
        intent: LiveRealtimeSessionIntent,
        active: LiveRealtimeSessionIntent?,
        requiresPrompt: Bool,
        reason: String
    ) {
        let intentLabel = sessionIntentLabel(intent)
        let activeLabel = active.map(sessionIntentLabel) ?? "none"
        print(
            """
            [LiveRealtimeSession] conflictCheck intent=\(intentLabel) \
            active=\(activeLabel) prompt=\(requiresPrompt) reason=\(reason)
            """
        )
    }
    #endif

    static func promptModel(for intent: LiveRealtimeSessionIntent) -> LiveRealtimeSessionSwitchPrompt {
        let endsBroadcast = currentHostingEndsBroadcastOnLeave()
        let message: String
        if endsBroadcast {
            message =
                "Leaving will end your live broadcast. Would you like to leave your current call to join this one?"
        } else {
            message = "Would you like to leave your current call to join this one?"
        }
        return LiveRealtimeSessionSwitchPrompt(
            title: "Leave Current Call?",
            message: message,
            endsActiveBroadcast: endsBroadcast
        )
    }

    static func isReopeningSameSession(_ intent: LiveRealtimeSessionIntent) -> Bool {
        switch intent {
        case .voice(let roomID):
            return RoomLiveVoiceCoordinator.shared.isEngagedInVoice(for: roomID)
                && RoomLiveVoiceCoordinator.shared.connectionState == .connected
        case .streamViewer(let roomID):
            if RoomBroadcastCoordinator.shared.isWatchingRoomConnected(roomID) {
                return true
            }
            return verifiedObsOwnerPublicWatchContinuation(for: intent)
        case .streamHost(let roomID):
            let obs = TradeRoomObsBroadcastController.shared
            guard obs.hostContextRoomID == roomID else { return false }
            if obs.isEstablishingPrivateObsSession(for: roomID) {
                return true
            }
            if obs.phase == .preparing || obs.phase == .livePublic {
                return true
            }
            return RoomBroadcastCoordinator.shared.isObsHostLivePublicWatch
                && RoomBroadcastCoordinator.shared.watchSession?.roomID == roomID
        }
    }

    static func activeOccupancy() -> LiveRealtimeSessionIntent? {
        let voice = RoomLiveVoiceCoordinator.shared
        if let session = voice.session,
           voice.isEngagedInVoice(for: session.roomID) || voice.isJoining || voice.isLeaving
        {
            return .voice(roomID: session.roomID)
        }

        let broadcast = RoomBroadcastCoordinator.shared
        if broadcast.isWatching || broadcast.isBusy,
           let session = broadcast.watchSession
        {
            return .streamViewer(roomID: session.roomID)
        }

        let obs = TradeRoomObsBroadcastController.shared
        if obs.phase != .idle,
           let roomID = obs.hostContextRoomID
        {
            return .streamHost(roomID: roomID)
        }

        if broadcast.isObsHostBroadcastBarActive || broadcast.isObsHostLivePublicWatch,
           let roomID = broadcast.watchSession?.roomID ?? obs.hostContextRoomID
        {
            return .streamHost(roomID: roomID)
        }

        return nil
    }

    private static func currentHostingEndsBroadcastOnLeave() -> Bool {
        let obs = TradeRoomObsBroadcastController.shared
        if obs.phase == .livePublic {
            return true
        }
        if obs.phase == .preparing, obs.broadcastSessionId != nil {
            return true
        }
        return RoomBroadcastCoordinator.shared.isObsHostLivePublicWatch
    }

    /// Clears any active voice, viewer, or host session before joining another.
    static func disconnectActiveSessions(resuming intent: LiveRealtimeSessionIntent? = nil) async {
        let obs = TradeRoomObsBroadcastController.shared
        let broadcast = RoomBroadcastCoordinator.shared
        let voice = RoomLiveVoiceCoordinator.shared

        let preserveObsStartup =
            shouldPreserveObsStartupWhenResuming(intent: intent)
            || shouldPreserveObsHostWhenResumingViewerWatch(intent: intent)

        #if DEBUG
        if preserveObsStartup {
            print(
                """
                [LiveRealtimeSession] disconnect skipObsTeardown \
                resuming=\(intent.map(sessionIntentLabel) ?? "nil")
                """
            )
        } else {
            print("[LiveRealtimeSession] disconnect full teardown")
        }
        #endif

        if !preserveObsStartup, let roomID = obs.hostContextRoomID {
            switch obs.phase {
            case .livePublic:
                await obs.endStream(roomID: roomID)
            case .preparing:
                await obs.cancelObsPreparation(roomID: roomID)
            case .idle:
                break
            }
        }

        if voice.session != nil {
            await voice.leave(reason: .replaced, clearError: true)
        }

        if broadcast.isWatching {
            await broadcast.leaveWatch()
        } else if broadcast.isBusy {
            await broadcast.leaveWatch()
        }

        if !preserveObsStartup {
            await broadcast.disconnectObsHostPreview()
        }

        #if DEBUG
        print("[LiveRealtimeSession] disconnect complete")
        #endif
    }

    private static func shouldPreserveObsStartupWhenResuming(intent: LiveRealtimeSessionIntent?) -> Bool {
        guard case .streamHost(let targetRoom)? = intent else { return false }
        let obs = TradeRoomObsBroadcastController.shared
        guard obs.hostContextRoomID == targetRoom else { return false }
        if obs.isEstablishingPrivateObsSession(for: targetRoom) { return true }
        return obs.phase == .preparing
    }

    /// If Leave & Join is mistakenly confirmed, do not end the host's live OBS broadcast when resuming program watch.
    private static func shouldPreserveObsHostWhenResumingViewerWatch(
        intent: LiveRealtimeSessionIntent?
    ) -> Bool {
        guard let intent else { return false }
        return verifiedObsOwnerPublicWatchContinuation(for: intent)
    }
}