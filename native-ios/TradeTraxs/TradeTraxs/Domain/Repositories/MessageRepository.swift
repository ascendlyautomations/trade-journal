import Foundation

/// Inbox bootstrap, conversations plus profiles already embedded in the PostgREST join.
nonisolated struct ConversationListResult: Sendable {
    var items: [Conversation]
    var nextCursor: String?
    /// Participant profiles from `conversation_participants.profiles(...)`, seed session cache.
    var embeddedProfiles: [Profile]

    var page: CursorPage<Conversation> {
        CursorPage(items: items, nextCursor: nextCursor)
    }
}

nonisolated protocol MessageRepository: Sendable {
    /// Inbox list, web `fetchUserDmConversations` + unread/mute pipeline.
    func conversations(page: PageRequest) async throws -> ConversationListResult
    func conversation(id: ConversationID) async throws -> Conversation
    func messages(
        in conversationID: ConversationID,
        page: PageRequest
    ) async throws -> CursorPage<Message>
    /// Bounded single-row hydrate when Realtime payload is insufficient.
    func message(id: MessageID, in conversationID: ConversationID) async throws -> Message?
    func send(_ message: Message) async throws -> Message
    /// Web `mark_conversation_read(p_conversation_id)`, no extra parameters.
    func markRead(conversationID: ConversationID) async throws
    /// Web `mark_conversation_unread(p_conversation_id)`.
    func markUnread(conversationID: ConversationID) async throws
    /// Web `ensureDmConversation`, find existing 1:1 or create shell + participants.
    func createConversation(participantIDs: [ProfileID]) async throws -> Conversation
    /// Targeted duplicate DM lookup, used by creation coordinator after local inbox scan.
    func findExistingDirectConversationID(
        viewerID: ProfileID,
        recipientID: ProfileID
    ) async throws -> ConversationID?
    /// Block check for DM/group creation, `users_have_active_block`.
    func usersHaveActiveBlock(viewerID: ProfileID, otherID: ProfileID) async -> Bool
    /// Create 1:1 shell + participants; returns domain from known profile without refetch.
    func createDirectConversation(viewerID: ProfileID, recipient: Profile) async throws -> Conversation
    /// Create group shell + participants; returns domain from known profiles without refetch.
    func createGroupConversation(
        viewerID: ProfileID,
        recipients: [Profile],
        name: String?
    ) async throws -> Conversation
    /// Web messages `handleDeleteConversation`, delete own `conversation_participants` row.
    func deleteConversation(id: ConversationID) async throws
    /// Web `saveGroupSettings` / avatar upload — update `conversations` for group chats.
    func updateGroupConversationDetails(
        conversationID: ConversationID,
        patch: GroupConversationDetailsPatch
    ) async throws -> Conversation
    /// `rpc_v1_leave_group_conversation` — server derives actor from `auth.uid()` only.
    func leaveGroupConversation(conversationID: ConversationID) async throws -> GroupLeaveConversationOutcome
    /// Web `deleteForEveryone`, soft-delete own DM (`messages.deleted_for_everyone = true`).
    func deleteMessageForEveryone(_ messageID: MessageID, in conversationID: ConversationID) async throws
    /// Web `deleteForMe`, per-user hide via `message_deletions`.
    func deleteMessageForMe(_ messageID: MessageID, in conversationID: ConversationID) async throws
    /// Web `setConversationNotificationsEnabled`, per-user mute via `conversation_member_preferences`.
    func setConversationNotificationsEnabled(
        conversationID: ConversationID,
        enabled: Bool
    ) async throws
    /// Web `setConversationPinned`, per-user inbox pin via `conversation_member_preferences`.
    func setConversationPinned(conversationID: ConversationID, pinned: Bool) async throws
    /// Personal inbox pins (`conversation_member_preferences.is_pinned`). Nil ids = full viewer set.
    func fetchPinnedConversationIDs(conversationIDs: [ConversationID]?) async throws -> Set<ConversationID>
    /// Membership + hidden-block gated hydrate for pinned threads off the current inbox page.
    func fetchInboxConversations(ids: [ConversationID]) async throws -> [Conversation]
    /// Web `get_dm_block_status`.
    func fetchDmBlockStatus(conversationID: ConversationID) async throws -> DmBlockStatus
    /// Web `get_user_block_status`.
    func fetchUserBlockStatus(otherID: ProfileID) async throws -> DmBlockStatus
    /// Web `set_dm_user_block`.
    func setDmUserBlock(conversationID: ConversationID, blocked: Bool) async throws -> DmBlockStatus
    /// Profile-level block without an existing conversation, `set_user_block`.
    func setUserBlock(otherID: ProfileID, blocked: Bool) async throws -> DmBlockStatus
    /// Blocked accounts list, `list_blocked_accounts` (definer profile read for blocked peers).
    func fetchBlockedAccounts() async throws -> [BlockedAccount]
    /// Bidirectional block peers, `get_active_block_peer_ids` (Feed filtering).
    func fetchActiveBlockPeerIDs() async throws -> Set<ProfileID>
    /// Muted 1:1 peers, `list_muted_dm_peers`.
    func fetchMutedDirectMessagePeers() async throws -> [MutedDirectMessagePeer]
    /// DM message reactions, same emoji set as Trade Rooms (`message_reactions` table).
    func insertMessageReaction(
        conversationID: ConversationID,
        messageID: MessageID,
        userID: ProfileID,
        reaction: String
    ) async throws -> RoomMessageReaction
    func deleteMessageReaction(id: String) async throws
}

extension MessageRepository {
    func message(id: MessageID, in conversationID: ConversationID) async throws -> Message? {
        throw AppError.notImplemented(feature: "message(id:in:)")
    }

    func fetchDmBlockStatus(conversationID: ConversationID) async throws -> DmBlockStatus {
        throw AppError.notImplemented(feature: "fetchDmBlockStatus")
    }

    func fetchUserBlockStatus(otherID: ProfileID) async throws -> DmBlockStatus {
        throw AppError.notImplemented(feature: "fetchUserBlockStatus")
    }

    func setDmUserBlock(conversationID: ConversationID, blocked: Bool) async throws -> DmBlockStatus {
        throw AppError.notImplemented(feature: "setDmUserBlock")
    }

    func setUserBlock(otherID: ProfileID, blocked: Bool) async throws -> DmBlockStatus {
        throw AppError.notImplemented(feature: "setUserBlock")
    }

    func fetchBlockedAccounts() async throws -> [BlockedAccount] {
        throw AppError.notImplemented(feature: "fetchBlockedAccounts")
    }

    func fetchActiveBlockPeerIDs() async throws -> Set<ProfileID> {
        throw AppError.notImplemented(feature: "fetchActiveBlockPeerIDs")
    }

    func fetchMutedDirectMessagePeers() async throws -> [MutedDirectMessagePeer] {
        throw AppError.notImplemented(feature: "fetchMutedDirectMessagePeers")
    }

    func insertMessageReaction(
        conversationID: ConversationID,
        messageID: MessageID,
        userID: ProfileID,
        reaction: String
    ) async throws -> RoomMessageReaction {
        throw AppError.notImplemented(feature: "insertMessageReaction")
    }

    func deleteMessageReaction(id: String) async throws {
        throw AppError.notImplemented(feature: "deleteMessageReaction")
    }

    func deleteMessageForMe(_ messageID: MessageID, in conversationID: ConversationID) async throws {
        throw AppError.notImplemented(feature: "deleteMessageForMe")
    }

    func updateGroupConversationDetails(
        conversationID: ConversationID,
        patch: GroupConversationDetailsPatch
    ) async throws -> Conversation {
        throw AppError.notImplemented(feature: "updateGroupConversationDetails")
    }

    func leaveGroupConversation(conversationID: ConversationID) async throws -> GroupLeaveConversationOutcome {
        throw AppError.notImplemented(feature: "leaveGroupConversation")
    }

    func setConversationPinned(conversationID: ConversationID, pinned: Bool) async throws {
        throw AppError.notImplemented(feature: "setConversationPinned")
    }

    func fetchPinnedConversationIDs(conversationIDs: [ConversationID]?) async throws -> Set<ConversationID> {
        throw AppError.notImplemented(feature: "fetchPinnedConversationIDs")
    }

    func fetchInboxConversations(ids: [ConversationID]) async throws -> [Conversation] {
        throw AppError.notImplemented(feature: "fetchInboxConversations")
    }
}
