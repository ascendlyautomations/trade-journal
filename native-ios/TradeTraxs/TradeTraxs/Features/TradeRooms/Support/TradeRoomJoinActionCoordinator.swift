import Foundation
import Observation
#if DEBUG
import OSLog
#endif

/// Shared Trade Room join/request mutations + optimistic reconciliation for discovery surfaces.
@Observable
@MainActor
final class TradeRoomJoinActionCoordinator {
    static let shared = TradeRoomJoinActionCoordinator()

    private(set) var mutationStates: [RoomID: TradeRoomDiscoveryJoinState] = [:]
    private(set) var lastErrorMessage: String?

    private init() {}

    func effectiveState(
        for room: ExploreRoomSuggestion,
        isJoined: Bool
    ) -> TradeRoomDiscoveryJoinState {
        TradeRoomJoinPresentation.resolveState(
            isJoined: isJoined,
            joinPolicy: room.joinPolicy,
            joinRequestState: room.viewerJoinRequestState,
            mutationOverride: mutationStates[room.id]
        )
    }

    func isJoined(roomID: RoomID, inboxStore: MessagesInboxStore) -> Bool {
        TradeRoomMembershipStore.shared.isJoined(roomID)
            || inboxStore.rooms.contains(where: { $0.id == roomID })
    }

    @discardableResult
    func performJoinAction(
        room: ExploreRoomSuggestion,
        viewerID: ProfileID,
        rooms: any RoomRepository,
        inboxStore: MessagesInboxStore? = nil,
        onDirectJoinSucceeded: (() async -> Void)? = nil
    ) async -> TradeRoomDiscoveryJoinState {
        let store = inboxStore ?? MessagesInboxStore.shared
        let presentationBefore = effectiveState(
            for: room,
            isJoined: isJoined(roomID: room.id, inboxStore: store)
        )
        if (try? await rooms.membership(roomID: room.id, profileID: viewerID)) != nil {
            mutationStates[room.id] = .joined
#if DEBUG
            Self.logJoinCoordinatorOutcome(
                room: room,
                prior: presentationBefore,
                inboxStore: store,
                returned: .joined,
                note: "existingMembershipRow"
            )
#endif
            return .joined
        }
        _ = await TradeRoomStaleMembershipReconciler.reconcileOptimisticJoinState(
            roomID: room.id,
            viewerID: viewerID,
            rooms: rooms,
            inboxStore: store
        )
        let joined = isJoined(roomID: room.id, inboxStore: store)
        let current = effectiveState(for: room, isJoined: joined)
        guard TradeRoomJoinPresentation.isInteractive(current) else {
#if DEBUG
            Self.logJoinCoordinatorOutcome(
                room: room,
                prior: presentationBefore,
                inboxStore: store,
                returned: current,
                note: "notInteractive"
            )
#endif
            return current
        }

        mutationStates[room.id] = TradeRoomJoinPresentation.mutationPhase(
            for: TradeRoomJoinPresentation.action(for: room.joinPolicy)
        )
        lastErrorMessage = nil

        let outcome = await TradeRoomJoinFlow.attemptJoin(room: room, viewerID: viewerID, rooms: rooms)

        let resolved: TradeRoomDiscoveryJoinState
        switch outcome {
        case .joined(let membership, _):
            mutationStates[room.id] = .joined
            TradeRoomMembershipSync.applyJoined(
                suggestion: room,
                viewerID: viewerID,
                inboxStore: store,
                confirmedMembership: membership
            )
            await onDirectJoinSucceeded?()
            ExperienceHaptics.play(.success)
            resolved = .joined
        case .requested:
            mutationStates[room.id] = .requested
            ExperienceHaptics.play(.success)
            resolved = .requested
        case .pending:
            mutationStates[room.id] = .requested
            resolved = .requested
        case .banned:
            mutationStates.removeValue(forKey: room.id)
            lastErrorMessage = "You cannot join this room."
            ExperienceHaptics.play(.warning)
            resolved = .idle
        case .error(let message):
            if isAlreadyPendingError(message: message) {
                mutationStates[room.id] = .requested
                resolved = .requested
            } else {
                mutationStates.removeValue(forKey: room.id)
                lastErrorMessage = message
                ExperienceHaptics.play(.warning)
                resolved = .idle
            }
        }
#if DEBUG
        Self.logJoinCoordinatorOutcome(
            room: room,
            prior: presentationBefore,
            inboxStore: store,
            returned: resolved,
            note: String(describing: outcome)
        )
#endif
        return resolved
    }

    @discardableResult
    func performRequest(
        room: ExploreRoomSuggestion,
        viewerID: ProfileID,
        rooms: any RoomRepository,
        inboxStore: MessagesInboxStore? = nil
    ) async -> TradeRoomDiscoveryJoinState {
        await performJoinAction(
            room: room,
            viewerID: viewerID,
            rooms: rooms,
            inboxStore: inboxStore
        )
    }

    func patchJoined(_ roomID: RoomID) {
        mutationStates[roomID] = .joined
    }

    func patchRequested(_ roomID: RoomID) {
        mutationStates[roomID] = .requested
    }

    func clearMutation(for roomID: RoomID) {
        mutationStates.removeValue(forKey: roomID)
    }

    private func isAlreadyPendingError(message: String) -> Bool {
        let lowered = message.lowercased()
        return lowered.contains("pending") || lowered.contains("already")
    }

#if DEBUG
    private static let joinDebugLogger = Logger(subsystem: "com.tradetraxs.app", category: "TradeRoomJoin")

    private static func logJoinCoordinatorOutcome(
        room: ExploreRoomSuggestion,
        prior: TradeRoomDiscoveryJoinState,
        inboxStore: MessagesInboxStore,
        returned: TradeRoomDiscoveryJoinState,
        note: String
    ) {
        let inboxHasRoom = inboxStore.rooms.contains { $0.id == room.id }
        let membershipStoreJoined = TradeRoomMembershipStore.shared.isJoined(room.id)
        joinDebugLogger.info(
            """
            coordinatorOutcome room=\(room.id.rawValue, privacy: .public) \
            policy=\(room.joinPolicy.rawValue, privacy: .public) prior=\(String(describing: prior), privacy: .public) \
            inbox=\(inboxHasRoom, privacy: .public) membershipStore=\(membershipStoreJoined, privacy: .public) \
            returned=\(String(describing: returned), privacy: .public) note=\(note, privacy: .public)
            """
        )
    }
#endif
}