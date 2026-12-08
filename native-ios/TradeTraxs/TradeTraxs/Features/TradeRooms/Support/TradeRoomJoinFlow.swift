import Foundation
#if DEBUG
import OSLog
#endif

/// Web `attemptTradeRoomJoin` parity, ban check, approval requests, approved → `room_members` insert.
@MainActor
enum TradeRoomJoinFlow {
    enum Result: Sendable, Equatable {
        case joined(membership: RoomMembership, alreadyMember: Bool)
        case requested(status: TradeRoomJoinRequestState)
        case pending
        case banned
        case error(String)
    }

    static func attemptJoin(
        room: ExploreRoomSuggestion,
        viewerID: ProfileID,
        rooms: any RoomRepository
    ) async -> Result {
        await attemptJoin(
            roomID: room.id,
            joinPolicy: room.joinPolicy,
            isPrivate: false,
            viewerID: viewerID,
            rooms: rooms
        )
    }

    static func attemptJoin(
        roomID: RoomID,
        joinPolicy: TradeRoomJoinPolicy,
        isPrivate: Bool,
        viewerID: ProfileID,
        rooms: any RoomRepository
    ) async -> Result {
        let requiresApproval = TradeRoomJoinPresentation.requiresJoinApproval(
            isPrivate: isPrivate,
            joinPolicy: joinPolicy
        )
        let existingRequest = try? await rooms.viewerJoinRequest(roomID: roomID)
#if DEBUG
        joinDebugLog(
            """
            joinAttemptStart room=\(roomID.rawValue) policy=\(joinPolicy) private=\(isPrivate) \
            requiresApproval=\(requiresApproval) existingRequest=\(String(describing: existingRequest))
            """
        )
#endif
        if MessagesInboxSupport.isLocalDevelopmentProfile(viewerID) || roomID.rawValue.hasPrefix("dev-") {
            let stub = RoomMembership(
                roomID: roomID,
                profileID: viewerID,
                role: .member,
                joinedAt: .now,
                notificationsEnabled: true
            )
            return .joined(membership: stub, alreadyMember: false)
        }

        if (try? await rooms.isViewerBanned(from: roomID, profileID: viewerID)) == true {
#if DEBUG
            joinDebugLog("joinAttemptResult room=\(roomID.rawValue) banned")
#endif
            return .banned
        }

        if requiresApproval {
            if let existing = existingRequest {
                if existing == .pending {
                    let result: Result = .pending
#if DEBUG
                    joinDebugLog("joinAttemptResult room=\(roomID.rawValue) pending")
#endif
                    return result
                }
                if existing == .approved {
                    return await completeDirectJoin(roomID: roomID, viewerID: viewerID, rooms: rooms)
                }
            }

            do {
                let status = try await rooms.requestJoin(roomID: roomID)
                if status == .approved {
                    return await completeDirectJoin(roomID: roomID, viewerID: viewerID, rooms: rooms)
                }
                let result: Result = .requested(status: status)
#if DEBUG
                joinDebugLog("joinAttemptResult room=\(roomID.rawValue) requested status=\(status)")
#endif
                return result
            } catch {
                let result: Result = .error(ProfileSectionSupport.message(for: error))
#if DEBUG
                joinDebugLog("joinAttemptResult room=\(roomID.rawValue) error=\(ProfileSectionSupport.message(for: error))")
#endif
                return result
            }
        }

        return await completeDirectJoin(roomID: roomID, viewerID: viewerID, rooms: rooms)
    }

    private static func completeDirectJoin(
        roomID: RoomID,
        viewerID: ProfileID,
        rooms: any RoomRepository
    ) async -> Result {
        let hadRow = (try? await rooms.membership(roomID: roomID, profileID: viewerID)) != nil
#if DEBUG
        joinDebugLog(
            """
            membershipLookup room=\(roomID.rawValue) viewer=\(viewerID.rawValue) hadRow=\(hadRow)
            """
        )
#endif
        do {
            let membership = try await rooms.join(roomID: roomID, profileID: viewerID)
            let result: Result = .joined(membership: membership, alreadyMember: hadRow)
#if DEBUG
            joinDebugLog(
                """
                joinAttemptResult room=\(roomID.rawValue) joined role=\(membership.role) \
                alreadyMember=\(hadRow)
                """
            )
#endif
            return result
        } catch {
            let result: Result = .error(ProfileSectionSupport.message(for: error))
#if DEBUG
            joinDebugLog(
                "joinAttemptResult room=\(roomID.rawValue) error=\(ProfileSectionSupport.message(for: error))"
            )
#endif
            return result
        }
    }

#if DEBUG
    private static let joinDebugLogger = Logger(subsystem: "com.tradetraxs.app", category: "TradeRoomJoin")

    private static func joinDebugLog(_ message: String) {
        joinDebugLogger.info("\(message, privacy: .public)")
    }
#endif
}