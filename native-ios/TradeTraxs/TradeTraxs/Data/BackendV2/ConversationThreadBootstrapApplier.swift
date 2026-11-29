import Foundation

/// Maps `ConversationThreadBootstrapV1` into native conversation + message domain models.
nonisolated enum ConversationThreadBootstrapApplier {
    struct Applied: Sendable {
        var conversation: Conversation
        var messages: [Message]
        var nextCursor: String?
        var hasMoreMessages: Bool
        var markReadApplied: Bool
        var notificationsMarkedRead: Int
        var skippedMessages: Int
        var blockStatus: DmBlockStatus?
    }

    @MainActor
    static func apply(
        _ bootstrap: ConversationThreadBootstrapV1,
        conversationID: ConversationID,
        viewerID: ProfileID,
        detailCache: DetailPresentationCache
    ) throws -> Applied {
        try bootstrap.validateContractVersion()
        try bootstrap.validateRequiredFields()

        let convoWire = bootstrap.data.conversation
        let participantIDs = bootstrap.data.participants.map { ProfileID($0.user_id) }

        for participant in bootstrap.data.participants {
            guard let profileWire = participant.profiles else { continue }
            let profileID = ProfileID(profileWire.id ?? participant.user_id)
            let username = profileWire.username ?? "user"
            let displayName = ProfileIdentitySanitizer.sanitizedPublicField(username) ?? username
            let profile = Profile(
                id: profileID,
                userID: UserID(profileID.rawValue),
                username: username,
                displayName: displayName,
                bio: nil,
                avatar: profileWire.avatar_url.flatMap {
                    MediaReference(id: $0, kind: .image, altText: nil)
                },
                traderType: .futures,
                tradingStyle: nil,
                primaryMarket: nil,
                startedTradingAt: nil,
                isPrivate: false,
                isCreator: false,
                createdAt: .now
            )
            detailCache.seed(profile)
        }

        let isGroup = convoWire.is_group.value ?? false
        let rawPeerUsername = bootstrap.data.participants.first(where: { ProfileID($0.user_id) != viewerID })?
            .profiles?.username
        let peerUsername: String? = {
            if isGroup { return rawPeerUsername }
            let trimmed = rawPeerUsername?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            return trimmed.isEmpty ? "user" : trimmed
        }()
        let deletedPeer = ConversationInboxActivity.isDeletedDirectPeer(
            isGroup: isGroup,
            peerUsername: peerUsername
        )

        var messages: [Message] = []
        var skipped = 0
        messages.reserveCapacity(bootstrap.data.messages.count)
        for row in bootstrap.data.messages {
            if row.deleted_for_everyone.value == true {
                skipped += 1
                continue
            }
            do {
                messages.append(try mapMessage(row, viewerID: viewerID, conversationID: conversationID))
            } catch {
                skipped += 1
            }
        }

        if bootstrap.data.messages.isEmpty == false, messages.isEmpty, skipped > 0 {
            throw ConversationThreadContractError.malformedMessage("all message rows failed mapping")
        }

        messages = MessageChronology.sortAscending(messages)
        let latestMessage = MessageChronology.newest(in: messages)
        let conversation = Conversation(
            id: ConversationID(convoWire.id),
            participantProfileIDs: participantIDs,
            title: convoWire.name,
            peerUsername: peerUsername,
            avatar: convoWire.avatar_url.flatMap {
                MediaReference(id: $0, kind: .image, altText: nil)
            },
            isGroup: isGroup,
            isPinned: MessagesInboxStore.shared.isPinned(conversationID),
            lastMessagePreview: deletedPeer
                ? nil
                : latestMessage.map { ConversationInboxActivity.preview(for: $0) },
            lastMessageAt: latestMessage?.createdAt,
            lastMessageID: latestMessage?.id,
            unreadCount: Int(bootstrap.data.unread_count.value ?? 0),
            isMuted: bootstrap.data.notifications_enabled.value == false,
            updatedAt: latestMessage?.createdAt ?? .distantPast
        )

        let blockStatus: DmBlockStatus? = {
            guard let block = bootstrap.data.block_status else { return nil }
            let otherRaw = block.other_user_id.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !otherRaw.isEmpty else { return nil }
            return DmBlockStatus(
                otherUserID: ProfileID(otherRaw),
                blockedByMe: block.blocked_by_me.value == true,
                blockedByOther: block.blocked_by_other.value == true
            )
        }()

        return Applied(
            conversation: conversation,
            messages: messages,
            nextCursor: bootstrap.data.next_message_cursor,
            hasMoreMessages: bootstrap.data.has_more_messages.value ?? false,
            markReadApplied: bootstrap.data.mark_read.applied.value ?? false,
            notificationsMarkedRead: Int(bootstrap.data.notifications_marked_read.value ?? 0),
            skippedMessages: skipped,
            blockStatus: blockStatus
        )
    }

    private static func mapMessage(
        _ row: ConversationThreadMessageV1,
        viewerID: ProfileID,
        conversationID: ConversationID
    ) throws -> Message {
        let trimmedID = row.id.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmedID.isEmpty else {
            throw ConversationThreadContractError.malformedMessage("message.id")
        }
        guard let createdRaw = row.created_at,
              let createdAt = ISO8601.date(from: createdRaw)
        else {
            throw ConversationThreadContractError.malformedMessage("message.created_at")
        }

        let senderRaw = row.sender_id?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        guard !senderRaw.isEmpty else {
            throw ConversationThreadContractError.malformedMessage("message.sender_id")
        }
        let sender = ProfileID(senderRaw)

        let tradeID = row.trade_id.flatMap { raw -> TradeID? in
            let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            return trimmed.isEmpty ? nil : TradeID(trimmed)
        }
        let isTrade = (row.type?.lowercased() == "trade") || tradeID != nil
        let imageURL = row.image_url?.trimmingCharacters(in: .whitespacesAndNewlines)
        let audioURL = row.audio_url?.trimmingCharacters(in: .whitespacesAndNewlines)
        let isVoice = row.type?.lowercased() == "voice" || !(audioURL?.isEmpty ?? true)
        let voiceDuration = row.audio_duration_ms.map { Double($0) / 1_000.0 }

        let attachments: [MessageAttachment] = {
            if let tradeID {
                return [
                    MessageAttachment(
                        id: tradeID.rawValue,
                        media: MediaReference(id: tradeID.rawValue, kind: .file, altText: "Shared trade"),
                        tradeID: tradeID
                    ),
                ]
            }
            if let audioURL, !audioURL.isEmpty {
                return [
                    MessageAttachment(
                        id: audioURL,
                        media: MediaReference(id: audioURL, kind: .audio, altText: nil),
                        tradeID: nil,
                        durationSeconds: voiceDuration
                    ),
                ]
            }
            guard let imageURL, !imageURL.isEmpty else { return [] }
            return [
                MessageAttachment(
                    id: imageURL,
                    media: MediaReference(id: imageURL, kind: .image, altText: nil),
                    tradeID: nil
                ),
            ]
        }()

        let sharedContent = SharedContentReference.resolve(
            type: row.type,
            postID: row.post_id,
            profilePostID: row.profile_post_id,
            achievementPostID: row.achievement_post_id,
            reelID: row.reel_id,
            tradeID: row.trade_id
        )

        let kind: MessageKind = {
            if row.is_system.value == true { return .system }
            if isTrade { return .tradeShare }
            if let raw = row.type?.lowercased(), raw == "system" { return .system }
            if isVoice { return .voice }
            if StoryReplyMessageSupport.isStoryReply(type: row.type, content: row.content) {
                return .storyReply
            }
            if StoryShareMessageSupport.isStoryShare(type: row.type, content: row.content) {
                return .storyShare
            }
            if ProfileShareMessageSupport.isProfileShare(type: row.type, content: row.content) {
                return .profileShare
            }
            if let sharedContent,
               sharedContent.messageKind != .tradeShare
            {
                return sharedContent.messageKind
            }
            return attachments.isEmpty ? .text : .media
        }()

        let resolvedSharedContent: SharedContentReference? = {
            if isTrade, let tradeID { return .trade(tradeID) }
            if kind == .feedPostShare || kind == .profilePostShare
                || kind == .achievementPostShare || kind == .reelShare
            {
                return sharedContent
            }
            return nil
        }()

        let replyID = row.parent_message_id.flatMap { raw -> MessageID? in
            let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            return trimmed.isEmpty ? nil : MessageID(trimmed)
        }

        let isRead = row.seen_by.contains(viewerID.rawValue)
        let reactions = (row.message_reactions ?? []).compactMap {
            mapBootstrapReaction($0, fallbackMessageID: MessageID(trimmedID))
        }

        return Message(
            id: MessageID(trimmedID),
            conversationID: conversationID,
            senderProfileID: sender,
            kind: kind,
            body: isTrade
                ? SharedContentMessageSupport.tradeShareStoredBody(from: row.content)
                : row.content,
            attachments: attachments,
            replyToMessageID: replyID,
            createdAt: createdAt,
            isReadByViewer: isRead,
            sharedContent: resolvedSharedContent,
            roomReactions: reactions
        )
    }

    private static func mapBootstrapReaction(
        _ row: ConversationThreadMessageReactionV1,
        fallbackMessageID: MessageID
    ) -> RoomMessageReaction? {
        guard let id = row.id?.trimmingCharacters(in: .whitespacesAndNewlines), !id.isEmpty,
              let reaction = row.reaction?.trimmingCharacters(in: .whitespacesAndNewlines),
              !reaction.isEmpty,
              MessageReactionValidation.isValid(reaction)
        else { return nil }
        let messageRaw = row.message_id?.trimmingCharacters(in: .whitespacesAndNewlines)
        let messageID = messageRaw.flatMap { raw -> MessageID? in
            raw.isEmpty ? nil : MessageID(raw)
        } ?? fallbackMessageID
        guard let userRaw = row.user_id?.trimmingCharacters(in: .whitespacesAndNewlines), !userRaw.isEmpty
        else { return nil }
        return RoomMessageReaction(
            id: id,
            messageID: RoomMessageID(messageID.rawValue),
            userID: ProfileID(userRaw),
            reaction: reaction,
            createdAt: nil
        )
    }
}
