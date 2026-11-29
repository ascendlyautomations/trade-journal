import Foundation

enum AICoachTradePickerBootstrap {
    @MainActor
    static func resolveProfileID(
        stored: ProfileID?,
        session: (any SessionProviding)?
    ) async -> ProfileID? {
        if let session {
            let userID = await session.currentUserID
            if case .viewer(let profileID) = SessionViewerIdentity.resolve(
                userID: userID,
                demoExperienceActive: AppLaunchController.shared.isDemoExperienceActive
            ) {
                return profileID
            }
        }
        if let stored { return stored }
        return SessionBootstrapStore.shared.last.map { ProfileID($0.data.viewer.id) }
    }

    @MainActor
    static func store(
        existing: AICoachTradePickerStore?,
        trades: any TradeRepository,
        rpc: (any RPCClient)?,
        detailCache: DetailPresentationCache?,
        session: (any SessionProviding)?,
        profileID: ProfileID?,
        conversationTradeIDs: Set<TradeID> = []
    ) async -> AICoachTradePickerStore? {
        guard let profileID = await resolveProfileID(stored: profileID, session: session) else {
            #if DEBUG
            AICoachTradePickerTrace.profileUnavailable(reason: "session_unresolved")
            #endif
            return existing
        }
        if let existing,
           existing.profileID == profileID,
           existing.matchesInfrastructure(rpc: rpc, detailCache: detailCache, session: session)
        {
            existing.conversationTradeIDs = conversationTradeIDs
            return existing
        }
        let created = AICoachTradePickerStore(
            trades: trades,
            rpc: rpc,
            detailCache: detailCache,
            session: session,
            profileID: profileID
        )
        created.conversationTradeIDs = conversationTradeIDs
        return created
    }
}