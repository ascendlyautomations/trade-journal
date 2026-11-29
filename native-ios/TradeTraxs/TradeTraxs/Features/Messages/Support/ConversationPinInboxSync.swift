import Foundation

/// Personal inbox pin fetch + hydration without touching messaging RPCs.
@MainActor
enum ConversationPinInboxSync {
    static func refresh(
        messages: any MessageRepository,
        inboxStore: MessagesInboxStore
    ) async {
        do {
            let serverPins = try await messages.fetchPinnedConversationIDs(conversationIDs: nil)
            inboxStore.reconcileServerPinnedIDs(serverPins)
            let loadedIDs = Set(inboxStore.conversations.map(\.id))
            let missing = serverPins.subtracting(loadedIDs)
            guard !missing.isEmpty else { return }
            let hydrated = try await messages.fetchInboxConversations(ids: Array(missing))
            inboxStore.mergeConversationsFromBootstrap(hydrated)
            inboxStore.reconcileServerPinnedIDs(serverPins)
        } catch {
            // Preserve cached pin state when the prefs fetch fails.
        }
    }
}