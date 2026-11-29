import Foundation

enum AICoachConversationDeletionSupport {
    struct BulkDeleteResult: Sendable {
        var deletedIDs: Set<AIConversationID>
        var failedIDs: [AIConversationID]
        var lastErrorMessage: String?
    }

    static func deleteConversations(
        ids: Set<AIConversationID>,
        ai: any AIRepository,
        activeConversationID: AIConversationID?,
        onDeleted: (AIConversationID) -> Void,
        onActiveConversationDeleted: () -> Void
    ) async -> BulkDeleteResult {
        var deleted: Set<AIConversationID> = []
        var failed: [AIConversationID] = []
        var lastError: String?
        let ordered = Array(ids)
        for id in ordered {
            do {
                try await ai.deleteAICoachConversation(id: id)
                deleted.insert(id)
                onDeleted(id)
                if id == activeConversationID {
                    onActiveConversationDeleted()
                }
            } catch {
                failed.append(id)
                lastError = UserFacingError.message(for: error)
            }
        }
        return BulkDeleteResult(
            deletedIDs: deleted,
            failedIDs: failed,
            lastErrorMessage: lastError
        )
    }
}