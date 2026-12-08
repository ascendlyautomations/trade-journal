import XCTest
@testable import TradeTraxs

@MainActor
final class TradeRoomsExperienceTests: XCTestCase {
    override func setUp() {
        super.setUp()
        MessagesInboxStore.shared.resetForTesting()
        MessagingDomain.shared.invalidate()
        SessionTradeRoomsDiscoveryStore.shared.invalidate()
        TradeRoomFavoritesStore.shared.resetForTesting()
        TradeRoomMembershipStore.shared.resetForTesting()
        TradeRoomConfirmedMembershipCache.resetForTesting()
        TradeRoomNotificationPreferencesStore.shared.resetForTesting()
    }

    func testRoomChannelNotificationPreferencesRespectRoomMasterMute() {
        let roomID = RoomID("room-notify")
        let general = RoomChannel(
            id: RoomChannelID("general"),
            roomID: roomID,
            name: "General",
            position: 0,
            allowMembersChat: true
        )
        let alerts = RoomChannel(
            id: RoomChannelID("alerts"),
            roomID: roomID,
            name: "Alerts",
            position: 1,
            allowMembersChat: true
        )
        let prefs: [RoomChannelID: Bool] = [
            general.id: true,
            alerts.id: false,
        ]
        XCTAssertTrue(
            RoomChannelNotificationPreferences.anyRoomChannelNotificationsEnabled(
                roomLevelEnabled: true,
                channels: [general, alerts],
                prefsBySectionID: prefs
            )
        )
        XCTAssertFalse(
            RoomChannelNotificationPreferences.anyRoomChannelNotificationsEnabled(
                roomLevelEnabled: false,
                channels: [general, alerts],
                prefsBySectionID: prefs
            )
        )
        XCTAssertFalse(
            RoomChannelNotificationPreferences.channelNotificationsEnabled(
                prefsBySectionID: prefs,
                channelID: alerts.id
            )
        )
    }

    func testRejoinPatchBodyEncodesExplicitNullLeftAt() throws {
        let data = try SupabaseJSONEncoding.encode(TradeRoomMembershipRejoinPatchBody())
        let json = try XCTUnwrap(
            JSONSerialization.jsonObject(with: data) as? [String: Any]
        )
        XCTAssertTrue(json["left_at"] is NSNull)
        XCTAssertEqual(json["notification_enabled"] as? Bool, true)
    }

    func testStaleMembershipReconcilerClearsOptimisticJoinWhenServerRowInactive() async {
        let room = RoomID("room-demo-left")
        let viewer = ProfileID("viewer-stale")
        TradeRoomMembershipStore.shared.setJoined(room, joined: true)
        let inbox = MessagesInboxStore.shared
        inbox.replaceRooms([TradeRoomsFixtures.room(id: room) ?? TradeRoom(
            id: room,
            ownerProfileID: ProfileID("owner"),
            name: "Demo",
            slug: "demo",
            description: nil,
            image: nil,
            memberCount: 1,
            showsOnProfile: true,
            createdAt: .now
        )])
        let repo = InactiveMembershipStubRepository()
        TradeRoomConfirmedMembershipCache.store(
            RoomMembership(
                roomID: room,
                profileID: viewer,
                role: .member,
                joinedAt: .now,
                notificationsEnabled: true
            ),
            for: room
        )
        let active = await TradeRoomStaleMembershipReconciler.reconcileOptimisticJoinState(
            roomID: room,
            viewerID: viewer,
            rooms: repo,
            inboxStore: inbox
        )
        XCTAssertFalse(active)
        XCTAssertFalse(TradeRoomMembershipStore.shared.isJoined(room))
        XCTAssertFalse(inbox.rooms.contains { $0.id == room })
        XCTAssertNil(TradeRoomConfirmedMembershipCache.membership(for: room))
    }

    func testApplyJoinedInvalidatesStaleDiskSnapshot() {
        let room = RoomID("room-rejoin-disk")
        let viewer = ProfileID("viewer-rejoin")
        let tradeRoom = TradeRoom(
            id: room,
            ownerProfileID: ProfileID("owner"),
            name: "Rejoin",
            slug: "rejoin",
            description: nil,
            image: nil,
            memberCount: 5,
            showsOnProfile: true,
            createdAt: .now
        )
        SocialPersistedCacheCoordinator.persistRoomSnapshot(
            viewerID: viewer,
            roomID: room,
            room: tradeRoom,
            membership: nil,
            channels: [],
            selectedChannelID: nil,
            channelThreads: [:]
        )
        let membership = RoomMembership(
            roomID: room,
            profileID: viewer,
            role: .member,
            joinedAt: .now,
            notificationsEnabled: true
        )
        TradeRoomMembershipSync.applyJoined(
            tradeRoom: tradeRoom,
            viewerID: viewer,
            inboxStore: MessagesInboxStore.shared,
            confirmedMembership: membership
        )
        XCTAssertNil(SocialPersistedCacheCoordinator.restoreRoomSnapshot(viewerID: viewer, roomID: room))
    }

    func testLeaveRejoinSendLifecycleOnStubRepository() async throws {
        let room = RoomID("room-lifecycle-send")
        let viewer = ProfileID("viewer-lifecycle-send")
        let repo = LeaveRejoinLifecycleStubRepository(roomID: room, viewerID: viewer)
        let activeBeforeLeave = try await repo.membership(roomID: room, profileID: viewer)
        XCTAssertNotNil(activeBeforeLeave)
        try await repo.leave(roomID: room, profileID: viewer)
        let inactiveAfterLeave = try await repo.membership(roomID: room, profileID: viewer)
        XCTAssertNil(inactiveAfterLeave)
        let joined = try await repo.join(roomID: room, profileID: viewer)
        XCTAssertEqual(joined.roomID, room)
        let activeAfterRejoin = try await repo.membership(roomID: room, profileID: viewer)
        XCTAssertNotNil(activeAfterRejoin)
        let channel = RoomChannelID("general")
        let saved = try await repo.send(
            RoomMessage(
                id: RoomMessageID("m1"),
                roomID: room,
                senderProfileID: viewer,
                body: "hello",
                attachedTradeID: nil,
                media: [],
                parentMessageID: nil,
                channelID: channel,
                isPinned: false,
                createdAt: .now
            )
        )
        XCTAssertEqual(saved.body, "hello")
    }

    func testApplyLeftInvalidatesPersistedRoomSnapshot() {
        let room = RoomID("room-disk-invalidate")
        let viewer = ProfileID("viewer-disk")
        let tradeRoom = TradeRoom(
            id: room,
            ownerProfileID: ProfileID("owner"),
            name: "Disk",
            slug: "disk",
            description: nil,
            image: nil,
            memberCount: 2,
            showsOnProfile: true,
            createdAt: .now
        )
        SocialPersistedCacheCoordinator.persistRoomSnapshot(
            viewerID: viewer,
            roomID: room,
            room: tradeRoom,
            membership: RoomMembership(
                roomID: room,
                profileID: viewer,
                role: .member,
                joinedAt: .now,
                notificationsEnabled: true
            ),
            channels: [],
            selectedChannelID: nil,
            channelThreads: [:]
        )
        TradeRoomMembershipSync.applyLeft(
            roomID: room,
            viewerID: viewer,
            inboxStore: MessagesInboxStore.shared
        )
        XCTAssertNil(SocialPersistedCacheCoordinator.restoreRoomSnapshot(viewerID: viewer, roomID: room))
    }

    func testStaleDiskMembershipDoesNotEnableComposerWhenServerInactive() async {
        let room = RoomID("room-stale-disk-member")
        let viewer = ProfileID("viewer-stale-disk")
        let tradeRoom = TradeRoom(
            id: room,
            ownerProfileID: ProfileID("owner-stale"),
            name: "Stale",
            slug: "stale",
            description: nil,
            image: nil,
            memberCount: 3,
            showsOnProfile: true,
            isPrivate: false,
            joinPolicy: .open,
            createdAt: .now
        )
        SocialPersistedCacheCoordinator.persistRoomSnapshot(
            viewerID: viewer,
            roomID: room,
            room: tradeRoom,
            membership: RoomMembership(
                roomID: room,
                profileID: viewer,
                role: .member,
                joinedAt: .now,
                notificationsEnabled: true
            ),
            channels: [
                RoomChannel(
                    id: RoomChannelID("general"),
                    roomID: room,
                    name: "general",
                    position: 0,
                    allowMembersChat: true
                ),
            ],
            selectedChannelID: RoomChannelID("general"),
            channelThreads: [:]
        )
        defer { SocialPersistedCacheCoordinator.invalidateRoomSnapshot(viewerID: viewer, roomID: room) }

        let repo = InactiveMembershipStubRepository()
        let viewModel = RoomConversationViewModel(
            roomID: room,
            rooms: repo,
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: MessagesInboxStore.shared
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }
        XCTAssertNil(viewModel.membership)
        XCTAssertFalse(viewModel.canShowComposer)
    }

    func testJoinFlowSurfacesErrorWhenMembershipCannotBeConfirmed() async {
        let room = RoomID("room-join-fail")
        let viewer = ProfileID("viewer-join-fail")
        let suggestion = ExploreRoomSuggestion(
            id: room,
            name: "Fail Join",
            slug: "fail-join",
            description: nil,
            memberCount: 1,
            ownerProfileID: ProfileID("owner"),
            isJoined: false,
            isOwner: false,
            isMember: false,
            joinPolicy: .open
        )
        let repo = JoinFailsAfterWriteStubRepository()
        let outcome = await TradeRoomJoinFlow.attemptJoin(
            room: suggestion,
            viewerID: viewer,
            rooms: repo
        )
        guard case .error(let message) = outcome else {
            XCTFail("Expected join error, got \(outcome)")
            return
        }
        XCTAssertTrue(message.contains("confirm room membership") || message.contains("join"))
    }

    func testMembershipStoreMergePreservesOptimisticJoinAndHonorsLeave() {
        let room = RoomID("room-opt")
        TradeRoomMembershipStore.shared.setJoined(room, joined: true)
        XCTAssertTrue(TradeRoomMembershipStore.shared.isJoined(room))

        TradeRoomMembershipStore.shared.mergeServerMembership([])
        XCTAssertTrue(TradeRoomMembershipStore.shared.isJoined(room))

        TradeRoomMembershipStore.shared.mergeServerMembership([room])
        XCTAssertTrue(TradeRoomMembershipStore.shared.isJoined(room))

        TradeRoomMembershipStore.shared.setJoined(room, joined: false)
        XCTAssertFalse(TradeRoomMembershipStore.shared.isJoined(room))

        TradeRoomMembershipStore.shared.mergeServerMembership([room])
        XCTAssertFalse(TradeRoomMembershipStore.shared.isJoined(room))
    }

    func testTradeRoomAccessModePreservesLegacyPrivateUntilPublic() {
        var config = TradeRoomConfiguration.defaultDraft(username: "trader")
        config.preservesLegacyPrivate = true
        config.visibility = .private
        config.joinPolicy = .open
        XCTAssertEqual(config.accessMode, .requestToJoin)
        XCTAssertTrue(config.persistedIsPrivate)
        XCTAssertEqual(config.effectiveJoinPolicy, .open)

        config.accessMode = .publicOpen
        XCTAssertFalse(config.preservesLegacyPrivate)
        XCTAssertFalse(config.persistedIsPrivate)
        XCTAssertEqual(config.effectiveJoinPolicy, .open)

        config.accessMode = .requestToJoin
        XCTAssertFalse(config.persistedIsPrivate)
        XCTAssertEqual(config.joinPolicy, .approval)
        XCTAssertEqual(config.effectiveJoinPolicy, .approval)
    }

    func testJoinStateUsesMembershipStoreWhenRoomNotInDiscoveryPool() {
        let store = MessagesInboxStore.shared
        let viewer = TradeRoomsFixtures.viewerID
        TradeRoomsFixtures.seedInbox(store, viewerID: viewer)

        let roomID = RoomID("room-opt-discovery")
        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: TradeRoomsStubExploreRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )

        XCTAssertEqual(viewModel.joinState(for: roomID), .idle)

        TradeRoomMembershipStore.shared.setJoined(roomID, joined: true)
        XCTAssertEqual(viewModel.joinState(for: roomID), .joined)
    }

    func testHomeLoadsFixtureRoomsForDevelopmentViewer() async {
        let store = MessagesInboxStore.shared
        let viewer = TradeRoomsFixtures.viewerID
        TradeRoomsFixtures.seedInbox(store, viewerID: viewer)

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: TradeRoomsStubExploreRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )

        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        XCTAssertFalse(viewModel.items.isEmpty)
        XCTAssertTrue(viewModel.items.contains { $0.id == TradeRoomsFixtures.deskRoomID })
        XCTAssertEqual(viewModel.items.first { $0.id == TradeRoomsFixtures.deskRoomID }?.unreadCount, 5)
    }

    func testHomeSearchFiltersRooms() async {
        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: TradeRoomsStubExploreRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        viewModel.searchText = "risk"
        viewModel.searchChanged()
        XCTAssertEqual(viewModel.filteredItems.count, 1)
        XCTAssertEqual(viewModel.filteredItems.first?.room.name, "Risk First")
    }

    func testHomeSearchDiscoveryIncludesOfficialRoomsFromRPC() async {
        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)
        let official = ExploreRoomSuggestion(
            id: RoomID("official-futures"),
            name: "Futures Traders",
            slug: "futures-traders",
            roomKind: .official
        )
        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: TradeRoomsSearchExploreRepository(searchResults: [official]),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        viewModel.searchText = "futures"
        viewModel.searchChanged()
        await waitFor { viewModel.searchDiscoveryPhase == .loaded }

        XCTAssertTrue(
            viewModel.searchDiscoveryDisplayRooms.contains { $0.id == official.id && $0.isOfficial }
        )
    }

    func testRoomMessageReactionSemanticsAggregateAndPatch() {
        let viewer = ProfileID("viewer")
        let peer = ProfileID("peer")
        let messageID = RoomMessageID("m1")
        let reactions = [
            RoomMessageReaction(id: "r1", messageID: messageID, userID: peer, reaction: "👍", createdAt: nil),
            RoomMessageReaction(id: "r2", messageID: messageID, userID: viewer, reaction: "👍", createdAt: nil),
            RoomMessageReaction(id: "r3", messageID: messageID, userID: peer, reaction: "🔥", createdAt: nil),
        ]
        let summaries = RoomMessageReactionSemantics.aggregate(reactions, viewerID: viewer)
        XCTAssertEqual(summaries.map(\.emoji), ["👍", "🔥"])
        XCTAssertEqual(summaries.first?.count, 2)
        XCTAssertTrue(summaries.first?.reactedByViewer == true)

        let optimistic = RoomMessageReaction(
            id: "optimistic-m1-😂",
            messageID: messageID,
            userID: viewer,
            reaction: "😂",
            createdAt: nil
        )
        let inserted = RoomMessageReactionSemantics.patch(reactions, next: optimistic, mode: .insert)
        XCTAssertEqual(inserted.count, reactions.count)
        XCTAssertEqual(inserted.filter { $0.userID == viewer }.count, 1)
        XCTAssertEqual(inserted.first(where: { $0.userID == viewer })?.reaction, "😂")

        let duplicate = RoomMessageReactionSemantics.patch(
            inserted,
            next: RoomMessageReaction(id: "r1", messageID: messageID, userID: peer, reaction: "👍", createdAt: nil),
            mode: .insert
        )
        XCTAssertEqual(duplicate.count, inserted.count)
    }

    func testRoomPresenceSemanticsDedupesMultipleDevicesByUserID() {
        let now = ISO8601DateFormatter().string(from: Date())
        let earlier = ISO8601DateFormatter().string(from: Date().addingTimeInterval(-60))
        let state: [String: [RoomPresenceWireUser]] = [
            "device-a": [
                RoomPresenceWireUser(
                    userID: "user-1",
                    username: "alpha",
                    avatarURL: nil,
                    enteredAt: earlier
                ),
            ],
            "device-b": [
                RoomPresenceWireUser(
                    userID: "user-1",
                    username: "alpha",
                    avatarURL: "https://example.com/a.jpg",
                    enteredAt: now
                ),
            ],
            "device-c": [
                RoomPresenceWireUser(
                    userID: "user-2",
                    username: "beta",
                    avatarURL: nil,
                    enteredAt: now
                ),
            ],
        ]
        let deduped = RoomPresenceSemantics.dedupeByUserID(state)
        XCTAssertEqual(deduped.count, 2)
        let alpha = deduped.first { $0.userID == "user-1" }
        XCTAssertEqual(alpha?.enteredAt, now)
        XCTAssertEqual(alpha?.avatarURL, "https://example.com/a.jpg")
    }

    func testRoomConversationMapsMessagesOntoSharedTimeline() async {
        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let viewModel = RoomConversationViewModel(
            roomID: TradeRoomsFixtures.deskRoomID,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        XCTAssertFalse(viewModel.messages.isEmpty)
        XCTAssertFalse(viewModel.channels.isEmpty)
        XCTAssertEqual(viewModel.selectedChannel?.name.lowercased(), "general")
        XCTAssertTrue(viewModel.timeline.contains { item in
            if case .message = item { return true }
            return false
        })
        XCTAssertEqual(store.roomUnread[TradeRoomsFixtures.deskRoomID] ?? 0, 0)
    }

    func testOpenRoomClearsUnreadBadgeImmediately() async {
        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)
        let desk = TradeRoomsFixtures.deskRoomID
        XCTAssertEqual(store.roomUnread[desk] ?? 0, 5)

        let navStore = NavigationStore()
        navStore.sessionPhase = .authenticated
        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: TradeRoomsStubExploreRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: navStore),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        let item = viewModel.items.first { $0.id == desk }
        XCTAssertEqual(item?.unreadCount, 5)
        viewModel.openRoom(item!)
        XCTAssertEqual(store.roomUnread[desk] ?? 0, 0)
        XCTAssertEqual(viewModel.items.first { $0.id == desk }?.unreadCount, 0)
    }

    func testOpeningRoomConversationClearsInboxUnread() async {
        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)
        let desk = TradeRoomsFixtures.deskRoomID
        XCTAssertEqual(store.roomUnread[desk] ?? 0, 5)

        let viewModel = RoomConversationViewModel(
            roomID: desk,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }
        XCTAssertEqual(store.roomUnread[desk] ?? 0, 0)
        XCTAssertEqual(store.activeRoomID, desk)

        viewModel.stopRealtime()
        XCTAssertNil(store.activeRoomID)
    }

    func testMarkRoomUnreadRestoresBadgeWhenRoomNotActive() {
        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)
        let desk = TradeRoomsFixtures.deskRoomID
        store.markRoomRead(roomID: desk)
        XCTAssertEqual(store.roomUnread[desk] ?? 0, 0)
        store.markRoomUnread(roomID: desk)
        XCTAssertEqual(store.roomUnread[desk] ?? 0, 1)
        store.markRoomUnread(roomID: desk)
        XCTAssertEqual(store.roomUnread[desk] ?? 0, 2)
    }

    func testRoomMessageMappingDetectsImageURLContent() {
        let channelID = RoomChannelID("dev-room-desk-general")
        let roomMessage = RoomMessage(
            id: RoomMessageID("m1"),
            roomID: TradeRoomsFixtures.deskRoomID,
            senderProfileID: TradeRoomsFixtures.viewerID,
            body: "https://example.com/storage/v1/object/public/screenshots/a.jpg",
            attachedTradeID: nil,
            media: [],
            parentMessageID: nil,
            channelID: channelID,
            isPinned: false,
            createdAt: .now
        )
        let mapped = RoomMessageMapping.displayMessage(from: roomMessage)
        XCTAssertEqual(mapped.kind, .media)
        XCTAssertEqual(mapped.attachments.count, 1)
        XCTAssertEqual(mapped.conversationID, ConversationID(channelID.rawValue))
    }

    func testMembersFixtureIncludesOwnerAndRoles() {
        let room = TradeRoomsFixtures.room(id: TradeRoomsFixtures.deskRoomID)!
        let members = TradeRoomsFixtures.members(room: room, viewerID: TradeRoomsFixtures.viewerID)
        XCTAssertTrue(members.contains { $0.role == .owner })
        XCTAssertTrue(members.contains { $0.role == .admin })
    }

    func testSelectingTradesChannelLoadsOnlyThatChannelMessages() async {
        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let viewModel = RoomConversationViewModel(
            roomID: TradeRoomsFixtures.deskRoomID,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        let tradesChannel = viewModel.channels.first { $0.name.lowercased() == "trades" }
        XCTAssertNotNil(tradesChannel)
        viewModel.selectChannel(tradesChannel!.id)
        await waitFor {
            viewModel.selectedChannelID == tradesChannel!.id && !viewModel.messages.isEmpty
        }

        let tradeBubbles = viewModel.timeline.compactMap { item -> ConversationBubbleItem? in
            if case .message(let bubble) = item { return bubble }
            return nil
        }
        XCTAssertFalse(tradeBubbles.isEmpty)
        XCTAssertTrue(tradeBubbles.allSatisfy { $0.message.kind == .tradeShare })
        XCTAssertTrue(tradeBubbles.allSatisfy {
            $0.message.conversationID == ConversationID(tradesChannel!.id.rawValue)
        })
    }

    func testNotificationFocusOpensTradesSubRoomOnFreshConversationLoad() async {
        RoomNavigationFocusStore.shared.clear()
        defer { RoomNavigationFocusStore.shared.clear() }

        let tradesSection = "dev-room-desk-trades"
        RoomNavigationFocusStore.shared.seed(
            roomID: TradeRoomsFixtures.deskRoomID,
            sectionID: tradesSection,
            messageID: nil
        )

        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let viewModel = RoomConversationViewModel(
            roomID: TradeRoomsFixtures.deskRoomID,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        XCTAssertEqual(viewModel.selectedChannel?.name.lowercased(), "trades")
        XCTAssertFalse(viewModel.messages.isEmpty)
        XCTAssertTrue(
            viewModel.messages.allSatisfy {
                $0.conversationID == ConversationID(tradesSection)
            }
        )
    }

    func testNotificationPayloadEndToEndGeneralThenTradesSubRooms() async {
        RoomNavigationFocusStore.shared.clear()
        defer { RoomNavigationFocusStore.shared.clear() }

        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let trades = "dev-room-desk-trades"
        let general = "dev-room-desk-general"

        RoomNavigationFocusStore.shared.seed(
            roomID: TradeRoomsFixtures.deskRoomID,
            sectionID: general,
            messageID: nil,
            sectionName: "general"
        )
        let viewModel = RoomConversationViewModel(
            roomID: TradeRoomsFixtures.deskRoomID,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }
        XCTAssertEqual(viewModel.selectedChannelID?.rawValue, general)
        XCTAssertEqual(viewModel.selectedChannel?.name.lowercased(), "general")
        XCTAssertTrue(
            viewModel.messages.allSatisfy {
                $0.conversationID == ConversationID(general)
            }
        )
        XCTAssertTrue(viewModel.messages.allSatisfy {
            $0.conversationID.rawValue == viewModel.selectedChannelID?.rawValue
        })

        let userInfo: [AnyHashable: Any] = [
            "type": "room_mention",
            "href": "/community?room=desk&section=\(trades)&message=trade-msg-1",
            "roomId": TradeRoomsFixtures.deskRoomID.rawValue,
            "roomSlug": "desk",
            "sectionId": trades,
            "messageId": "trade-msg-1",
            "sectionName": "trades",
        ]
        let parsed = PushNotificationPayloadParser.parse(userInfo: userInfo)
        XCTAssertEqual(parsed.sectionID, trades)

        RoomNavigationFocusStore.shared.seed(
            roomID: TradeRoomsFixtures.deskRoomID,
            sectionID: parsed.sectionID,
            messageID: parsed.messageID,
            sectionName: parsed.rawUserInfo["section_name"]
        )
        viewModel.applyPendingNavigationFocusToLoadedRoom()
        await waitFor {
            viewModel.selectedChannel?.name.lowercased() == "trades" && !viewModel.messages.isEmpty
        }
        XCTAssertEqual(viewModel.selectedChannelID?.rawValue, trades)
        XCTAssertTrue(
            viewModel.messages.allSatisfy {
                $0.conversationID == ConversationID(trades)
            }
        )
        XCTAssertTrue(viewModel.messages.allSatisfy {
            $0.conversationID.rawValue == viewModel.selectedChannelID?.rawValue
        })
    }

    func testManualChannelSwitchAfterNotificationFocusReloadsMessages() async {
        RoomNavigationFocusStore.shared.clear()
        defer { RoomNavigationFocusStore.shared.clear() }

        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)
        let trades = "dev-room-desk-trades"

        RoomNavigationFocusStore.shared.seed(
            roomID: TradeRoomsFixtures.deskRoomID,
            sectionID: trades,
            messageID: nil,
            sectionName: "trades"
        )

        let viewModel = RoomConversationViewModel(
            roomID: TradeRoomsFixtures.deskRoomID,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded && viewModel.selectedChannel?.name.lowercased() == "trades" }

        let general = viewModel.channels.first { $0.name.lowercased() == "general" }
        XCTAssertNotNil(general)
        viewModel.selectChannel(general!.id)
        await waitFor { !viewModel.messages.isEmpty && viewModel.selectedChannelID == general?.id }
        XCTAssertTrue(
            viewModel.messages.allSatisfy {
                $0.conversationID == ConversationID(general!.id.rawValue)
            }
        )

        let tradesChannel = viewModel.channels.first { $0.name.lowercased() == "trades" }
        XCTAssertNotNil(tradesChannel)
        viewModel.selectChannel(tradesChannel!.id)
        await waitFor { !viewModel.messages.isEmpty && viewModel.selectedChannelID == tradesChannel?.id }
        XCTAssertTrue(
            viewModel.messages.allSatisfy {
                $0.conversationID == ConversationID(tradesChannel!.id.rawValue)
            }
        )
    }

    func testInRoomSecondAndThirdNotificationTransitionsGeneralTradesGeneral() async {
        RoomNavigationFocusStore.shared.clear()
        defer { RoomNavigationFocusStore.shared.clear() }

        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let trades = "dev-room-desk-trades"
        let general = "dev-room-desk-general"

        let viewModel = RoomConversationViewModel(
            roomID: TradeRoomsFixtures.deskRoomID,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }
        XCTAssertEqual(viewModel.selectedChannelID?.rawValue, general)
        XCTAssertTrue(viewModel.messages.allSatisfy { $0.conversationID.rawValue == general })

        var navStore = NavigationStore()
        navStore.sessionPhase = .authenticated
        let coordinator = NavigationCoordinator(store: navStore)
        let facade = NotificationRouterFacade(router: NotificationRouter())

        XCTAssertTrue(
            facade.route(
                NotificationDestination(
                    category: .roomMention,
                    threadID: "msg-trades-2",
                    tradeID: nil,
                    postID: nil,
                    reelID: nil,
                    profileID: nil,
                    conversationID: nil,
                    roomID: TradeRoomsFixtures.deskRoomID,
                    reportID: nil,
                    sectionID: trades,
                    messageID: "msg-trades-2",
                    rawUserInfo: ["type": "room_mention", "section_name": "trades"]
                ),
                using: coordinator,
                store: navStore
            )
        )
        XCTAssertNotNil(RoomNavigationFocusStore.shared.pendingFocus(for: TradeRoomsFixtures.deskRoomID))
        viewModel.adoptPendingNavigationFocus()
        await waitFor {
            viewModel.selectedChannelID?.rawValue == trades
                && viewModel.messages.allSatisfy { $0.conversationID.rawValue == trades }
        }
        XCTAssertEqual(viewModel.selectedChannel?.name.lowercased(), "trades")

        XCTAssertTrue(
            facade.route(
                NotificationDestination(
                    category: .roomMessage,
                    threadID: "msg-general-2",
                    tradeID: nil,
                    postID: nil,
                    reelID: nil,
                    profileID: nil,
                    conversationID: nil,
                    roomID: TradeRoomsFixtures.deskRoomID,
                    reportID: nil,
                    sectionID: general,
                    messageID: "msg-general-2",
                    rawUserInfo: ["type": "room_message", "section_name": "general"]
                ),
                using: coordinator,
                store: navStore
            )
        )
        viewModel.adoptPendingNavigationFocus()
        await waitFor {
            viewModel.selectedChannelID?.rawValue == general
                && viewModel.messages.allSatisfy { $0.conversationID.rawValue == general }
        }
        XCTAssertEqual(viewModel.selectedChannel?.name.lowercased(), "general")
    }

    func testNotificationFocusSelectedChannelMatchesSwitcherNotFirstChannel() async {
        RoomNavigationFocusStore.shared.clear()
        defer { RoomNavigationFocusStore.shared.clear() }

        let trades = "dev-room-desk-trades"
        RoomNavigationFocusStore.shared.seed(
            roomID: TradeRoomsFixtures.deskRoomID,
            sectionID: trades,
            messageID: nil,
            sectionName: "trades"
        )

        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let viewModel = RoomConversationViewModel(
            roomID: TradeRoomsFixtures.deskRoomID,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        let firstChannel = viewModel.channels.first
        XCTAssertNotEqual(viewModel.selectedChannelID, firstChannel?.id)
        XCTAssertEqual(viewModel.selectedChannel?.name.lowercased(), "trades")
        XCTAssertEqual(viewModel.selectedChannelID?.rawValue, trades)
        XCTAssertFalse(viewModel.messages.isEmpty)
        XCTAssertTrue(viewModel.messages.allSatisfy {
            $0.conversationID.rawValue == viewModel.selectedChannelID?.rawValue
        })
    }

    func testNavigationIntentGeneralTradesAnnouncementsThenManualSelect() async {
        RoomNavigationFocusStore.shared.clear()
        defer { RoomNavigationFocusStore.shared.clear() }

        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let general = "dev-room-desk-general"
        let trades = "dev-room-desk-trades"
        let announcements = "dev-room-desk-announcements"

        let viewModel = RoomConversationViewModel(
            roomID: TradeRoomsFixtures.deskRoomID,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }
        XCTAssertEqual(viewModel.selectedChannelID?.rawValue, general)

        RoomNavigationFocusStore.shared.seed(
            roomID: TradeRoomsFixtures.deskRoomID,
            sectionID: trades,
            messageID: nil,
            sectionName: "trades"
        )
        viewModel.applyNavigationIntentIfNeeded()
        await waitFor {
            viewModel.selectedChannelID?.rawValue == trades && !viewModel.messages.isEmpty
        }

        RoomNavigationFocusStore.shared.seed(
            roomID: TradeRoomsFixtures.deskRoomID,
            sectionID: announcements,
            messageID: nil,
            sectionName: "announcements"
        )
        viewModel.applyNavigationIntentIfNeeded()
        await waitFor {
            viewModel.selectedChannel?.name.lowercased() == "announcements" && !viewModel.messages.isEmpty
        }
        XCTAssertTrue(
            viewModel.messages.allSatisfy {
                $0.conversationID == ConversationID(announcements)
            }
        )

        let generalChannel = viewModel.channels.first { $0.name.lowercased() == "general" }
        XCTAssertNotNil(generalChannel)
        viewModel.selectChannel(generalChannel!.id)
        await waitFor { viewModel.selectedChannelID == generalChannel?.id && !viewModel.messages.isEmpty }
        XCTAssertNil(RoomNavigationFocusStore.shared.pendingIntent(for: TradeRoomsFixtures.deskRoomID))
        XCTAssertTrue(
            viewModel.messages.allSatisfy {
                $0.conversationID == ConversationID(general)
            }
        )
    }

    func testSeededNavigationIntentOverridesDefaultFirstChannelOnLoad() async {
        RoomNavigationFocusStore.shared.clear()
        defer { RoomNavigationFocusStore.shared.clear() }

        let trades = "dev-room-desk-trades"
        RoomNavigationFocusStore.shared.seed(
            roomID: TradeRoomsFixtures.deskRoomID,
            sectionID: trades,
            messageID: nil,
            sectionName: "trades"
        )

        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let viewModel = RoomConversationViewModel(
            roomID: TradeRoomsFixtures.deskRoomID,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        XCTAssertNotEqual(viewModel.selectedChannelID?.rawValue, "dev-room-desk-general")
        XCTAssertEqual(viewModel.selectedChannelID?.rawValue, trades)
        XCTAssertEqual(viewModel.channels.first?.name.lowercased(), "general")
    }

    func testDiskSnapshotYieldsToPendingNavigationIntent() async {
        RoomNavigationFocusStore.shared.clear()
        defer { RoomNavigationFocusStore.shared.clear() }

        let viewer = ProfileID("22222222-2222-2222-2222-222222222222")
        let roomID = RoomID("33333333-3333-3333-3333-333333333333")
        let general = RoomChannelID("\(roomID.rawValue)-general")
        let trades = RoomChannelID("\(roomID.rawValue)-trades")

        let room = TradeRoom(
            id: roomID,
            ownerProfileID: viewer,
            name: "Disk Nav Room",
            slug: "disk-nav-room",
            description: nil,
            image: nil,
            memberCount: 4,
            showsOnProfile: true,
            createdAt: .now
        )
        let channels = [
            RoomChannel(id: general, roomID: roomID, name: "general", position: 0, allowMembersChat: true),
            RoomChannel(id: trades, roomID: roomID, name: "trades", position: 1, allowMembersChat: true),
        ]
        let generalMessages = TradeRoomsFixtures.messages(
            roomID: TradeRoomsFixtures.deskRoomID,
            viewerID: viewer,
            channelID: RoomChannelID("dev-room-desk-general")
        ).map(RoomMessageMapping.displayMessage)
        let generalThread = SocialDiskCache.RoomChannelThreadBlob(
            channelID: general.rawValue,
            messages: generalMessages,
            nextOlderCursor: nil,
            hasMoreOlder: false,
            isLoaded: true
        )
        SocialPersistedCacheCoordinator.invalidateRoomSnapshot(viewerID: viewer, roomID: roomID)
        SocialPersistedCacheCoordinator.persistRoomSnapshot(
            viewerID: viewer,
            roomID: roomID,
            room: room,
            membership: RoomMembership(
                roomID: roomID,
                profileID: viewer,
                role: .member,
                joinedAt: .now,
                notificationsEnabled: true
            ),
            channels: channels,
            selectedChannelID: general,
            channelThreads: [general: generalThread]
        )
        defer { SocialPersistedCacheCoordinator.invalidateRoomSnapshot(viewerID: viewer, roomID: roomID) }

        RoomNavigationFocusStore.shared.seed(
            roomID: roomID,
            sectionID: trades.rawValue,
            messageID: nil,
            sectionName: "trades"
        )

        let rooms = DiskNavigationRoomRepository(roomID: roomID, viewerID: viewer)
        let viewModel = RoomConversationViewModel(
            roomID: roomID,
            rooms: rooms,
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: MessagesInboxStore.shared
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }
        await waitFor {
            viewModel.selectedChannelID == trades && !viewModel.messages.isEmpty
        }
        XCTAssertEqual(viewModel.selectedChannel?.name.lowercased(), "trades")
    }

    func testNotificationAnchorHighlightsSeededFixtureMessage() async {
        RoomNavigationFocusStore.shared.clear()
        defer { RoomNavigationFocusStore.shared.clear() }

        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)
        let target = MessageID("dev-room-desk-m4")
        let trades = "dev-room-desk-trades"

        RoomNavigationFocusStore.shared.seed(
            roomID: TradeRoomsFixtures.deskRoomID,
            sectionID: trades,
            messageID: target.rawValue,
            sectionName: "trades"
        )

        let viewModel = RoomConversationViewModel(
            roomID: TradeRoomsFixtures.deskRoomID,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }
        await waitFor(timeout: 3) {
            viewModel.messages.contains { $0.id == target }
                && (viewModel.pendingScrollMessageID == target || viewModel.highlightedMessageID == target)
        }
    }

    func testRapidChannelSwitchDoesNotLeakOtherChannelMessages() async {
        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let viewModel = RoomConversationViewModel(
            roomID: TradeRoomsFixtures.deskRoomID,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        let general = viewModel.channels.first { $0.name.lowercased() == "general" }!
        let trades = viewModel.channels.first { $0.name.lowercased() == "trades" }!
        let announcements = viewModel.channels.first { $0.name.lowercased() == "announcements" }!

        viewModel.selectChannel(trades.id)
        viewModel.selectChannel(announcements.id)
        viewModel.selectChannel(general.id)
        await waitFor {
            viewModel.selectedChannelID == general.id
                && viewModel.messages.allSatisfy { $0.conversationID.rawValue == general.id.rawValue }
        }
    }

    func testNavigationIntentSwitchesSubRoomWhileRoomAlreadyLoaded() async {
        RoomNavigationFocusStore.shared.clear()
        defer { RoomNavigationFocusStore.shared.clear() }

        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let viewModel = RoomConversationViewModel(
            roomID: TradeRoomsFixtures.deskRoomID,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        XCTAssertEqual(viewModel.selectedChannel?.name.lowercased(), "general")
        let generalConversationID = viewModel.messages.first?.conversationID

        let tradesChannel = viewModel.channels.first { $0.name.lowercased() == "trades" }
        XCTAssertNotNil(tradesChannel)

        RoomNavigationFocusStore.shared.seed(
            roomID: TradeRoomsFixtures.deskRoomID,
            sectionID: tradesChannel!.id.rawValue,
            messageID: nil
        )
        viewModel.applyPendingNavigationFocusToLoadedRoom()
        await waitFor {
            viewModel.selectedChannelID == tradesChannel?.id && !viewModel.messages.isEmpty
        }

        XCTAssertEqual(viewModel.selectedChannelID, tradesChannel?.id)
        XCTAssertEqual(viewModel.selectedChannel?.name.lowercased(), "trades")
        XCTAssertTrue(
            viewModel.messages.allSatisfy {
                $0.conversationID == ConversationID(tradesChannel!.id.rawValue)
            }
        )
        XCTAssertTrue(viewModel.messages.allSatisfy {
            $0.conversationID.rawValue == viewModel.selectedChannelID?.rawValue
        })
        XCTAssertNotEqual(viewModel.messages.first?.conversationID, generalConversationID)
    }

    func testChannelSwitchPreservesCachedMessages() async {
        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let viewModel = RoomConversationViewModel(
            roomID: TradeRoomsFixtures.deskRoomID,
            rooms: TradeRoomsStubRoomRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            uploadService: TradeRoomsStubUploadService(),
            objectStorage: TradeRoomsStubObjectStorage(),
            detailCache: DetailPresentationCache(),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        let generalID = viewModel.selectedChannelID
        let generalCount = viewModel.messages.count
        XCTAssertNotNil(generalID)

        let trades = viewModel.channels.first { $0.name.lowercased() == "trades" }!
        viewModel.selectChannel(trades.id)
        await waitFor { viewModel.selectedChannelID == trades.id }

        viewModel.selectChannel(generalID!)
        await waitFor { viewModel.selectedChannelID == generalID }
        XCTAssertEqual(viewModel.messages.count, generalCount)
    }

    func testBootstrapStructuredTradeShareMapsAttachmentTradeID() {
        let json = """
        {"share_type":"trade","trade_id":"trade-bootstrap-1"}
        """
        var dto = RoomDTO.Message()
        dto.id = "msg-1"
        dto.room_id = TradeRoomsFixtures.deskRoomID.rawValue
        dto.sender_id = TradeRoomsFixtures.viewerID.rawValue
        dto.type = "trade"
        dto.body = json
        dto.content = json
        dto.section_id = "dev-room-desk-trades"
        dto.created_at = "2026-01-01T00:00:00Z"
        let roomMessage = RoomMessageDTOMapper.mapMessage(dto)
        XCTAssertEqual(roomMessage?.attachedTradeID, TradeID("trade-bootstrap-1"))
        let display = roomMessage.map(RoomMessageMapping.displayMessage(from:))
        XCTAssertEqual(display?.kind, .tradeShare)
        XCTAssertEqual(display?.attachments.first?.tradeID, TradeID("trade-bootstrap-1"))
    }

    func testReferencedTradeIDsIncludesStructuredShareWithoutAttachment() {
        let message = Message(
            id: MessageID("m1"),
            conversationID: ConversationID("c1"),
            senderProfileID: ProfileID("u1"),
            kind: .tradeShare,
            body: nil,
            attachments: [],
            replyToMessageID: nil,
            createdAt: .now,
            isReadByViewer: true,
            sharedContent: .trade(TradeID("trade-structured"))
        )
        let ids = SharedContentMessageSupport.referencedTradeIDs(for: message)
        XCTAssertEqual(ids, [TradeID("trade-structured")])
    }

    func testRoomMessageMappingPreservesTradeShare() {
        let channelID = RoomChannelID("dev-room-desk-trades")
        let roomMessage = RoomMessage(
            id: RoomMessageID("t1"),
            roomID: TradeRoomsFixtures.deskRoomID,
            senderProfileID: TradeRoomsFixtures.viewerID,
            body: "Shared a trade",
            attachedTradeID: TradeID("trade-1"),
            media: [],
            parentMessageID: nil,
            channelID: channelID,
            isPinned: false,
            createdAt: .now
        )
        let mapped = RoomMessageMapping.displayMessage(from: roomMessage)
        XCTAssertEqual(mapped.kind, .tradeShare)
        XCTAssertEqual(mapped.attachments.first?.tradeID, TradeID("trade-1"))
        XCTAssertEqual(mapped.conversationID, ConversationID(channelID.rawValue))
    }

    func testDefaultDiscoveryModeIsYourRoomsWhenMember() async {
        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: TradeRoomsStubExploreRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        XCTAssertEqual(viewModel.discoveryMode, .yourRooms)
        XCTAssertFalse(viewModel.yourRooms.isEmpty)
    }

    func testDefaultDiscoveryModeIsYourRoomsWhenEmpty() async {
        let store = MessagesInboxStore.shared
        store.resetForTesting()

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: TradeRoomsStubExploreRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }

        XCTAssertEqual(viewModel.discoveryMode, .yourRooms)
        XCTAssertTrue(viewModel.yourRooms.isEmpty)
    }

    func testRoomSwitcherOrdersFavoritesWithinOwnedAndJoinedGroups() {
        let viewer = TradeRoomsFixtures.viewerID
        let peerOwner = ProfileID("dev.follower.ada")
        let favoritedJoined = ExploreRoomSuggestion(
            id: TradeRoomsFixtures.riskRoomID,
            name: "Fav Joined",
            slug: "fav-joined",
            memberCount: 10,
            ownerProfileID: peerOwner,
            isJoined: true,
            isMember: true,
            isFavorited: true
        )
        let plainJoined = ExploreRoomSuggestion(
            id: RoomID("room.plain-joined"),
            name: "Plain Joined",
            slug: "plain-joined",
            memberCount: 9,
            ownerProfileID: peerOwner,
            isJoined: true,
            isMember: true
        )
        let favoritedOwned = ExploreRoomSuggestion(
            id: TradeRoomsFixtures.deskRoomID,
            name: "Fav Owned",
            slug: "fav-owned",
            memberCount: 5,
            ownerProfileID: viewer,
            isJoined: true,
            isOwner: true,
            isMember: true,
            isFavorited: true
        )
        let plainOwned = ExploreRoomSuggestion(
            id: RoomID("room.plain-owned"),
            name: "Plain Owned",
            slug: "plain-owned",
            memberCount: 4,
            ownerProfileID: viewer,
            isJoined: true,
            isOwner: true,
            isMember: true
        )
        TradeRoomFavoritesStore.shared.setFavorited(favoritedOwned.id, favorited: true)
        TradeRoomFavoritesStore.shared.setFavorited(favoritedJoined.id, favorited: true)
        let input = [plainJoined, favoritedOwned, plainOwned, favoritedJoined]
        let ordered = TradeRoomYourRoomsCatalog.orderOwnedFirstForSwitcher(input, viewerID: viewer)
        XCTAssertEqual(
            ordered.map(\.id),
            [favoritedOwned.id, plainOwned.id, favoritedJoined.id, plainJoined.id]
        )
    }

    func testRoomSwitcherOrdersOwnedRoomsFirstPreservingGroupOrder() {
        let viewer = TradeRoomsFixtures.viewerID
        let peerOwner = ProfileID("dev.follower.ada")
        let joinedA = ExploreRoomSuggestion(
            id: TradeRoomsFixtures.riskRoomID,
            name: "Joined A",
            slug: "joined-a",
            memberCount: 10,
            ownerProfileID: peerOwner,
            isJoined: true,
            isOwner: false,
            isMember: true
        )
        let owned1 = ExploreRoomSuggestion(
            id: TradeRoomsFixtures.deskRoomID,
            name: "Owned One",
            slug: "owned-one",
            memberCount: 5,
            ownerProfileID: viewer,
            isJoined: true,
            isOwner: true,
            isMember: true
        )
        let joinedB = ExploreRoomSuggestion(
            id: RoomID("room.joined-b"),
            name: "Joined B",
            slug: "joined-b",
            memberCount: 8,
            ownerProfileID: peerOwner,
            isJoined: true,
            isOwner: false,
            isMember: true
        )
        let owned2 = ExploreRoomSuggestion(
            id: RoomID("room.owned-two"),
            name: "Owned Two",
            slug: "owned-two",
            memberCount: 3,
            ownerProfileID: viewer,
            isJoined: true,
            isOwner: true,
            isMember: true
        )
        let input = [joinedA, owned1, joinedB, owned2]
        let ordered = TradeRoomYourRoomsCatalog.orderOwnedFirstForSwitcher(input, viewerID: viewer)
        XCTAssertEqual(ordered.map(\.id), [owned1.id, owned2.id, joinedA.id, joinedB.id])
    }

    func testViewerOwnedRoomResolvesFromInboxBeforeEmptyDetailCache() {
        let viewer = TradeRoomsFixtures.viewerID
        let store = MessagesInboxStore.shared
        store.resetForTesting()
        TradeRoomsFixtures.seedInbox(store, viewerID: viewer)
        let owned = TradeRoomsFixtures.rooms(ownerID: viewer).first!

        let cache = DetailPresentationCache()
        cache.seedOwnedTradeRoom(nil, for: viewer)

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: TradeRoomsStubExploreRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            detailCache: cache,
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        viewModel.syncOwnedTradeRoomPresentationFromLocalStores()

        XCTAssertEqual(viewModel.viewerOwnedRoom?.id, owned.id)
        XCTAssertEqual(cache.ownedTradeRoom(for: viewer)?.id, owned.id)
    }

    func testViewerOwnedRoomResolvesFromDetailCacheBeforeBootstrap() {
        let viewer = TradeRoomsFixtures.viewerID
        let store = MessagesInboxStore.shared
        store.resetForTesting()
        TradeRoomsFixtures.seedInbox(store, viewerID: viewer)
        let ownedRoom = TradeRoomsFixtures.rooms(ownerID: viewer).first!

        let cache = DetailPresentationCache()
        cache.seedOwnedTradeRoom(ownedRoom, for: viewer)

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: TradeRoomsStubExploreRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            detailCache: cache,
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )

        XCTAssertTrue(viewModel.isHeaderOwnershipResolved)
        XCTAssertEqual(viewModel.viewerOwnedRoom?.id, ownedRoom.id)
        XCTAssertNil(viewModel.viewerOwnedRoom?.imageURL)
    }

    func testYourRoomsListsOwnedRoomFirst() async {
        let store = MessagesInboxStore.shared
        let viewer = TradeRoomsFixtures.viewerID
        TradeRoomsFixtures.seedInbox(store, viewerID: viewer)

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: TradeRoomsStubExploreRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }
        viewModel.selectDiscoveryMode(.yourRooms)

        XCTAssertTrue(viewModel.yourRooms.first?.isOwner == true)
        XCTAssertTrue(viewModel.isViewerOwner(of: viewModel.yourRooms[0]))
        XCTAssertNotNil(viewModel.viewerOwnedRoom)
        XCTAssertTrue(viewModel.isHeaderOwnershipResolved)
    }

    func testYourRoomsMembershipBadgeShowsOwnerForOwnedRoom() async {
        let store = MessagesInboxStore.shared
        let viewer = TradeRoomsFixtures.viewerID
        TradeRoomsFixtures.seedInbox(store, viewerID: viewer)

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: TradeRoomsStubExploreRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.phase == .loaded }
        viewModel.selectDiscoveryMode(.yourRooms)

        let owned = viewModel.yourRooms.first { viewModel.isViewerOwner(of: $0) }
        let joined = viewModel.yourRooms.first { !viewModel.isViewerOwner(of: $0) }
        XCTAssertNotNil(owned)
        XCTAssertNotNil(joined)

        XCTAssertEqual(
            TradeRoomJoinPresentation.discoveryStatusTitle(
                isYourRoomsContext: true,
                isOwner: true,
                joinPolicy: owned!.joinPolicy,
                state: viewModel.joinState(for: owned!.id)
            ),
            "Owner"
        )
        XCTAssertEqual(
            TradeRoomJoinPresentation.discoveryStatusTitle(
                isYourRoomsContext: true,
                isOwner: false,
                joinPolicy: joined!.joinPolicy,
                state: viewModel.joinState(for: joined!.id)
            ),
            "Joined"
        )
    }

    func testAllScopeDiscoverySortsByAuthoritativeMemberCount() {
        let rooms = [
            ExploreRoomSuggestion(
                id: RoomID("room-low"),
                name: "Beta Room",
                slug: "beta",
                description: nil,
                memberCount: 10,
                imageURL: nil
            ),
            ExploreRoomSuggestion(
                id: RoomID("room-high"),
                name: "Alpha Room",
                slug: "alpha",
                description: nil,
                memberCount: 500,
                imageURL: nil
            ),
            ExploreRoomSuggestion(
                id: RoomID("room-tie-b"),
                name: "Same Count B",
                slug: "tie-b",
                description: nil,
                memberCount: 100,
                imageURL: nil
            ),
            ExploreRoomSuggestion(
                id: RoomID("room-tie-a"),
                name: "Same Count A",
                slug: "tie-a",
                description: nil,
                memberCount: 100,
                imageURL: nil
            ),
        ]
        let sorted = TradeRoomDiscoveryMemberCountSort.sorted(rooms)
        XCTAssertEqual(sorted.map(\.id.rawValue), [
            "room-high",
            "room-tie-a",
            "room-tie-b",
            "room-low",
        ])
    }

    func testMemberCountReconcilePreservesDiscoveryWhenListReturnsZeroForGuests() {
        XCTAssertEqual(
            RoomMemberCountReconcile.choose(
                listedActiveCount: 0,
                currentCount: 25,
                viewerCanQueryMemberList: false
            ),
            25
        )
        XCTAssertEqual(
            RoomMemberCountReconcile.choose(
                listedActiveCount: 30,
                currentCount: 25,
                viewerCanQueryMemberList: false
            ),
            30
        )
        XCTAssertEqual(
            RoomMemberCountReconcile.choose(
                listedActiveCount: 0,
                currentCount: 3,
                viewerCanQueryMemberList: true
            ),
            0
        )
        XCTAssertEqual(RoomMemberCountReconcile.adjustedAfterMembershipChange(currentCount: 25, delta: -1), 24)
    }

    func testAllScopePopularListUsesMemberCountSortNotFollowedCount() {
        let lowFollowHighMembers = ExploreRoomSuggestion(
            id: RoomID("dev.discovery.high-members"),
            name: "High Members",
            slug: "high-members",
            description: nil,
            memberCount: 900,
            imageURL: nil,
            followedMemberCount: 0
        )
        let highFollowLowMembers = ExploreRoomSuggestion(
            id: RoomID("dev.discovery.low-members"),
            name: "Low Members",
            slug: "low-members",
            description: nil,
            memberCount: 50,
            imageURL: nil,
            followedMemberCount: 200
        )
        let popularOrdered = TradeRoomDiscoveryMemberCountSort.sorted([
            highFollowLowMembers,
            lowFollowHighMembers,
        ])
        XCTAssertEqual(popularOrdered.first?.id, lowFollowHighMembers.id)
        XCTAssertEqual(popularOrdered.last?.id, highFollowLowMembers.id)
        XCTAssertTrue(TradeRoomDiscoveryScope.all.showsAllScopeUnifiedDiscoveryList)
    }

    @MainActor
    func testGettingStartedTradeRoomNavigationRequestsAllDiscoveryScope() {
        TradeRoomsHomeScreenStore.retireAll()
        TradeRoomsHomeScreenStore.requestDiscoveryScope(.all, host: .feed)
        XCTAssertEqual(TradeRoomsHomeScreenStore.consumePendingDiscoveryScope(for: .feed), .all)
    }

    func testDiscoveryHomeToggleOrderAndUnifiedScopes() {
        XCTAssertEqual(
            TradeRoomDiscoveryScope.homeToggleOrder,
            [.all, .popular, .yourRooms, .favorites]
        )
        XCTAssertEqual(TradeRoomDiscoveryScope.normalizedHomeScope(.official), .all)
        XCTAssertEqual(TradeRoomDiscoveryScope.normalizedHomeScope(.community), .all)
        XCTAssertTrue(TradeRoomDiscoveryScope.popular.showsUnifiedDiscoveryList)
        XCTAssertFalse(TradeRoomDiscoveryScope.popular.showsSuggestedDiscovery)
        XCTAssertTrue(TradeRoomDiscoveryScope.all.showsAllScopeUnifiedDiscoveryList)
        XCTAssertFalse(TradeRoomDiscoveryScope.all.showsSuggestedDiscovery)
        XCTAssertTrue(TradeRoomDiscoveryScope.official.showsUnifiedDiscoveryList)
        XCTAssertEqual(TradeRoomDiscoveryScope.official.bootstrapCacheScope, .official)
        XCTAssertEqual(TradeRoomDiscoveryScope.popular.bootstrapCacheScope, .all)
    }

    func testSuggestedRoomsKeepJoinButtonTitle() {
        XCTAssertEqual(
            TradeRoomJoinPresentation.discoveryStatusTitle(
                isYourRoomsContext: false,
                isOwner: false,
                joinPolicy: .open,
                state: .idle
            ),
            "Join"
        )
        XCTAssertEqual(
            TradeRoomJoinPresentation.discoveryStatusTitle(
                isYourRoomsContext: false,
                isOwner: true,
                joinPolicy: .open,
                state: .joined
            ),
            "Joined"
        )
    }

    func testDiscoverableRoomsExcludeJoinedMembership() async {
        let store = MessagesInboxStore.shared
        TradeRoomsFixtures.seedInbox(store)

        let discoveryRoom = ExploreRoomSuggestion(
            id: RoomID("dev.discovery.only"),
            name: "Discovery Only",
            slug: "discovery-only",
            description: "Not joined yet",
            memberCount: 42,
            imageURL: nil
        )
        let explore = TradeRoomsFilteringExploreRepository(
            rooms: [discoveryRoom, ExploreRoomSuggestion(
                id: TradeRoomsFixtures.deskRoomID,
                name: "Joined Room",
                slug: "joined",
                description: nil,
                memberCount: 10,
                imageURL: nil
            )]
        )

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: explore,
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: TradeRoomsFixtures.viewerID.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        viewModel.loadIfNeeded()
        await waitFor { viewModel.discoveryPhase == .loaded }

        XCTAssertEqual(viewModel.discoverableRooms.count, 1)
        XCTAssertEqual(viewModel.discoverableRooms.first?.id, discoveryRoom.id)
    }

    func testAllScopeExcludesViewerOwnedRoomEvenWhenHighlyRanked() async {
        let viewer = ProfileID("unit.test.discovery.all-scope")
        let store = MessagesInboxStore.shared
        store.resetForTesting()
        store.setPersistedViewerID(viewer)
        let ownedTradeRoom = TradeRoomsFixtures.rooms(ownerID: viewer).first!
        let cache = DetailPresentationCache()
        cache.seedOwnedTradeRoom(ownedTradeRoom, for: viewer)

        let ownedPopular = ExploreRoomSuggestion(
            id: ownedTradeRoom.id,
            name: "Owned Top Popular",
            slug: "owned-top",
            memberCount: 5_000,
            ownerProfileID: viewer,
            isOwner: true
        )
        let peerRoom = ExploreRoomSuggestion(
            id: RoomID("dev.discovery.peer"),
            name: "Peer Discovery",
            slug: "peer-discovery",
            memberCount: 100,
            ownerProfileID: ProfileID("dev.follower.ada")
        )
        let explore = TradeRoomsHomeBootstrapExploreRepository(
            yourRooms: [],
            popular: [ownedPopular, peerRoom]
        )

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: explore,
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            detailCache: cache,
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        viewModel.selectDiscoveryScope(.all)
        viewModel.loadIfNeeded()
        await waitFor { viewModel.discoveryPhase == .loaded }

        XCTAssertFalse(
            viewModel.allScopeDiscoverableRooms.contains { $0.id == ownedPopular.id }
        )
        XCTAssertEqual(viewModel.allScopeDiscoverableRooms.map(\.id), [peerRoom.id])
    }

    func testDiscoveryCategoryFilterUsesStoredCategoryAndExcludesOtherCategories() async {
        let viewer = ProfileID("unit.test.discovery.category-filter")
        let store = MessagesInboxStore.shared
        store.resetForTesting()
        store.setPersistedViewerID(viewer)

        let demoFutures = ExploreRoomSuggestion(
            id: RoomID("ab8e192f-5da0-477e-958b-1a83fc6e31af"),
            name: "Demo Trade Room",
            slug: "tradetraxs_demo-1791222769068",
            roomKind: .community,
            category: .futures
        )
        let officialFutures = ExploreRoomSuggestion(
            id: RoomID("3bf2ebcd-f189-4bd8-930c-51d61349f790"),
            name: "Futures Traders",
            slug: "futures-traders",
            roomKind: .official,
            category: .futures
        )
        let optionsOfficial = ExploreRoomSuggestion(
            id: RoomID("9d38241f-6ac5-4781-9468-d6d252417778"),
            name: "Options Traders",
            slug: "options-traders",
            roomKind: .official,
            category: .options
        )
        let explore = TradeRoomsHomeBootstrapExploreRepository(
            yourRooms: [],
            popular: [demoFutures, officialFutures, optionsOfficial]
        )

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: explore,
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        viewModel.selectDiscoveryScope(.all)
        viewModel.loadIfNeeded()
        await waitFor { viewModel.discoveryPhase == .loaded }

        XCTAssertEqual(
            viewModel.effectiveDiscoveryCategory(for: demoFutures),
            TradeRoomCategory.futures
        )
        XCTAssertEqual(
            viewModel.effectiveDiscoveryCategory(for: officialFutures),
            TradeRoomCategory.futures
        )

        viewModel.selectDiscoveryCategoryFilter(TradeRoomCategory.futures)
        let futuresIDs = Set(viewModel.allScopeDiscoverableRooms.map(\.id))
        XCTAssertTrue(futuresIDs.contains(demoFutures.id))
        XCTAssertTrue(futuresIDs.contains(officialFutures.id))
        XCTAssertFalse(futuresIDs.contains(optionsOfficial.id))
    }

    func testDiscoveryCategoryFilterPassesServerCategoryToBootstrap() async {
        let viewer = ProfileID("unit.test.discovery.server-category")
        let store = MessagesInboxStore.shared
        store.resetForTesting()
        store.setPersistedViewerID(viewer)
        SessionTradeRoomsDiscoveryStore.shared.invalidate(viewerID: viewer)

        let explore = TradeRoomsRecordingCategoryExploreRepository()
        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: explore,
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        viewModel.selectDiscoveryScope(.all)
        await viewModel.refresh()
        await waitFor { viewModel.discoveryPhase == .loaded }
        XCTAssertNil(explore.lastRequestedCategory)

        viewModel.selectDiscoveryCategoryFilter(.futures)
        await waitFor { explore.lastRequestedCategory == .futures }

        viewModel.selectDiscoveryCategoryFilter(.options)
        await waitFor { explore.lastRequestedCategory == .options }

        viewModel.selectDiscoveryCategoryFilter(nil)
        await waitFor { explore.lastRequestedCategory == nil }
    }

    func testBootstrapCategoryMetadataMergesWhenRoomFingerprintUnchanged() async {
        let viewer = ProfileID("unit.test.discovery.category-merge-fingerprint")
        let store = MessagesInboxStore.shared
        store.resetForTesting()
        store.setPersistedViewerID(viewer)

        let demoID = RoomID("ab8e192f-5da0-477e-958b-1a83fc6e31af")
        let optionsID = RoomID("9d38241f-6ac5-4781-9468-d6d252417778")
        let uncategorizedPopular = [
            ExploreRoomSuggestion(
                id: demoID,
                name: "Demo Trade Room",
                slug: "tradetraxs_demo-1791222769068",
                roomKind: .community,
                category: nil
            ),
            ExploreRoomSuggestion(
                id: optionsID,
                name: "Options Traders",
                slug: "options-traders",
                roomKind: .official,
                category: nil
            ),
        ]
        let categorizedPopular = [
            ExploreRoomSuggestion(
                id: demoID,
                name: "Demo Trade Room",
                slug: "tradetraxs_demo-1791222769068",
                roomKind: .community,
                category: .futures
            ),
            ExploreRoomSuggestion(
                id: optionsID,
                name: "Options Traders",
                slug: "options-traders",
                roomKind: .official,
                category: .options
            ),
        ]
        let explore = TradeRoomsStubExploreRepository()

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: explore,
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        viewModel.testing_applyHomeBootstrap(
            TradeRoomsHomeBootstrap(
                viewerID: viewer,
                scope: .all,
                yourRooms: [],
                suggested: [],
                popular: uncategorizedPopular,
                suggestedNextCursor: nil,
                popularNextCursor: nil
            ),
            viewerID: viewer
        )
        XCTAssertNil(viewModel.popularItems.first(where: { $0.id == demoID })?.category)

        viewModel.testing_applyHomeBootstrap(
            TradeRoomsHomeBootstrap(
                viewerID: viewer,
                scope: .all,
                yourRooms: [],
                suggested: [],
                popular: categorizedPopular,
                suggestedNextCursor: nil,
                popularNextCursor: nil
            ),
            viewerID: viewer
        )
        XCTAssertEqual(viewModel.popularItems.first(where: { $0.id == demoID })?.category, .futures)

        viewModel.selectDiscoveryScope(.all)
        viewModel.selectDiscoveryCategoryFilter(.futures)
        let futuresIDs = Set(viewModel.allScopeDiscoverableRooms.map(\.id))
        XCTAssertEqual(futuresIDs, [demoID])

        viewModel.selectDiscoveryCategoryFilter(.options)
        let optionsIDs = Set(viewModel.allScopeDiscoverableRooms.map(\.id))
        XCTAssertEqual(optionsIDs, [optionsID])
    }

    func testJoinedTabPinsOwnedRoomBeforeHighMemberJoinedRooms() async {
        let viewer = ProfileID("unit.test.discovery.joined-scope")
        let peerOwner = ProfileID("unit.test.discovery.peer-owner")
        let owned = ExploreRoomSuggestion(
            id: TradeRoomsFixtures.deskRoomID,
            name: "Owned Low Members",
            slug: "owned-low",
            memberCount: 3,
            ownerProfileID: viewer,
            isJoined: true,
            isOwner: true,
            isMember: true
        )
        let joined = ExploreRoomSuggestion(
            id: TradeRoomsFixtures.riskRoomID,
            name: "Joined High Members",
            slug: "joined-high",
            memberCount: 2_000,
            ownerProfileID: peerOwner,
            isJoined: true,
            isOwner: false,
            isMember: true
        )
        let explore = TradeRoomsHomeBootstrapExploreRepository(
            yourRooms: [joined, owned],
            popular: []
        )

        let store = MessagesInboxStore.shared
        store.resetForTesting()
        store.setPersistedViewerID(viewer)

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: explore,
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        viewModel.selectDiscoveryScope(.yourRooms)
        viewModel.loadIfNeeded()
        await waitFor { viewModel.discoveryPhase == .loaded }

        XCTAssertEqual(viewModel.yourRooms.first?.id, owned.id)
        XCTAssertEqual(viewModel.yourRooms.map(\.id), [owned.id, joined.id])
    }

    func testHandleRoomCreatedShowsOwnedRoomOnJoinedWithoutBootstrapReload() {
        let viewer = ProfileID("unit.test.discovery.room-created")
        let store = MessagesInboxStore.shared
        store.resetForTesting()
        store.setPersistedViewerID(viewer)

        let viewModel = TradeRoomsHomeViewModel(
            messages: TradeRoomsStubMessageRepository(),
            rooms: TradeRoomsStubRoomRepository(),
            explore: TradeRoomsStubExploreRepository(),
            profiles: TradeRoomsStubProfileRepository(),
            session: TradeRoomsStubSession(userID: viewer.rawValue),
            detailCache: DetailPresentationCache(),
            navigationCoordinator: NavigationCoordinator(store: NavigationStore()),
            inboxStore: store
        )
        let created = TradeRoomsFixtures.rooms(ownerID: viewer).first!
        viewModel.handleRoomCreated(created)
        viewModel.selectDiscoveryScope(.yourRooms)

        XCTAssertEqual(viewModel.yourRooms.first?.id, created.id)
        XCTAssertTrue(viewModel.isViewerOwner(of: viewModel.yourRooms[0]))
        XCTAssertTrue(viewModel.allScopeDiscoverableRooms.allSatisfy { $0.id != created.id })
    }

    func testPlatformAdminCanManageOfficialRoomOnly() {
        let adminViewer = ProfileID("admin-user")
        let roomID = RoomID("futures-traders")
        let official = TradeRoom(
            id: roomID,
            ownerProfileID: ProfileID("official.\(roomID.rawValue)"),
            name: "Futures Traders",
            slug: "futures-traders",
            description: nil,
            image: nil,
            memberCount: 100,
            showsOnProfile: true,
            roomKind: .official,
            createdAt: .now
        )
        let community = TradeRoom(
            id: RoomID("community-room"),
            ownerProfileID: ProfileID("someone-else"),
            name: "Desk",
            slug: "desk",
            description: nil,
            image: nil,
            memberCount: 5,
            showsOnProfile: true,
            roomKind: .community,
            createdAt: .now
        )

        XCTAssertFalse(
            TradeRoomManagementPermission.canManage(
                room: official,
                viewerID: adminViewer,
                isPlatformAdmin: false
            )
        )
        XCTAssertTrue(
            TradeRoomManagementPermission.canManage(
                room: official,
                viewerID: adminViewer,
                isPlatformAdmin: true
            )
        )
        XCTAssertFalse(
            TradeRoomManagementPermission.canManage(
                room: community,
                viewerID: adminViewer,
                isPlatformAdmin: true
            )
        )
        XCTAssertTrue(
            TradeRoomManagementPermission.canManage(
                room: community,
                viewerID: ProfileID("someone-else"),
                isPlatformAdmin: false
            )
        )
    }

    func testOwnerBadgeUsesAuthoritativeRPCFlagWithoutOwnerProfileID() {
        let room = ExploreRoomSuggestion(
            id: RoomID("room-owned"),
            name: "Owned",
            slug: "owned",
            ownerProfileID: nil,
            isOwner: true,
            isMember: true
        )
        XCTAssertTrue(
            TradeRoomJoinPresentation.discoveryStatusTitle(
                isYourRoomsContext: true,
                isOwner: room.viewerIsOwner,
                joinPolicy: .open,
                state: .joined
            ) == "Owner"
        )
    }

    func testConversationHeaderHidesOwnerAndJoinedStatusButtons() {
        XCTAssertFalse(
            TradeRoomJoinPresentation.showsConversationHeaderJoinButton(
                isOwner: true,
                isMember: true,
                state: .joined
            )
        )
        XCTAssertFalse(
            TradeRoomJoinPresentation.showsConversationHeaderJoinButton(
                isOwner: false,
                isMember: true,
                state: .joined
            )
        )
        XCTAssertTrue(
            TradeRoomJoinPresentation.showsConversationHeaderJoinButton(
                isOwner: false,
                isMember: false,
                state: .idle
            )
        )
        XCTAssertTrue(
            TradeRoomJoinPresentation.showsConversationHeaderJoinButton(
                isOwner: false,
                isMember: false,
                state: .requesting
            )
        )
    }

    func testManagedMemberRowDecodesProductionCreatedAtSchema() throws {
        let json = """
        [
          {
            "user_id": "user-1",
            "created_at": "2026-01-15T12:00:00Z",
            "profiles": {
              "id": "user-1",
              "username": "trader_one",
              "name": "Trader One",
              "avatar_url": "https://example.com/a.png"
            }
          }
        ]
        """.data(using: .utf8)!
        let rows = try JSONDecoder().decode([RoomDTO.ManagedMemberRow].self, from: json)
        XCTAssertEqual(rows.count, 1)
        XCTAssertEqual(rows[0].user_id, "user-1")
        XCTAssertEqual(rows[0].membershipJoinedAt, "2026-01-15T12:00:00Z")
        XCTAssertEqual(rows[0].profiles?.username, "trader_one")
    }

    func testManagedMemberRowFallsBackToLegacyJoinedAt() throws {
        let json = """
        [
          {
            "user_id": "user-2",
            "joined_at": "2025-06-01T08:30:00Z",
            "profiles": { "id": "user-2", "username": "legacy" }
          }
        ]
        """.data(using: .utf8)!
        let rows = try JSONDecoder().decode([RoomDTO.ManagedMemberRow].self, from: json)
        XCTAssertEqual(rows[0].membershipJoinedAt, "2025-06-01T08:30:00Z")
    }

    private func waitFor(
        timeout: TimeInterval = 2,
        _ condition: @escaping () -> Bool
    ) async {
        let start = Date()
        while !condition() {
            if Date().timeIntervalSince(start) > timeout {
                XCTFail("Timed out waiting for condition")
                return
            }
            try? await Task.sleep(nanoseconds: 20_000_000)
        }
    }
}

private struct TradeRoomsSearchExploreRepository: ExploreRepository {
    let searchResults: [ExploreRoomSuggestion]

    func discoverableProfiles(page: PageRequest) async throws -> CursorPage<Profile> {
        CursorPage(items: [], nextCursor: nil)
    }

    func socialCounts(for profileIDs: [ProfileID]) async throws -> ExploreSocialCounts { .empty }
    func tradeActivitySummaries(limit: Int) async throws -> [ProfileID: ExploreTraderRanking.TradeSummary] { [:] }
    func popularRooms(limit: Int) async throws -> [ExploreRoomSuggestion] { [] }
    func discoverRooms(
        mode: TradeRoomDiscoveryMode,
        scope: TradeRoomDiscoveryScope,
        limit: Int
    ) async throws -> [ExploreRoomSuggestion] { [] }
    func searchRooms(query: String, limit: Int) async throws -> [ExploreRoomSuggestion] {
        let lowered = query.lowercased()
        return searchResults.filter {
            $0.name.lowercased().contains(lowered) || $0.slug.lowercased().contains(lowered)
        }
    }
    func tradeRoomsHomeBootstrap(
        scope: TradeRoomDiscoveryScope,
        limit: Int,
        suggestedCursor: String?,
        popularCursor: String?,
        category: TradeRoomCategory?
    ) async throws -> TradeRoomsHomeBootstrap {
        _ = (suggestedCursor, popularCursor, category)
        return TradeRoomsFixtures.homeBootstrap(scope: scope)
    }
}

private struct TradeRoomsStubExploreRepository: ExploreRepository {
    func discoverableProfiles(page: PageRequest) async throws -> CursorPage<Profile> {
        CursorPage(items: [], nextCursor: nil)
    }

    func socialCounts(for profileIDs: [ProfileID]) async throws -> ExploreSocialCounts { .empty }
    func tradeActivitySummaries(limit: Int) async throws -> [ProfileID: ExploreTraderRanking.TradeSummary] { [:] }
    func popularRooms(limit: Int) async throws -> [ExploreRoomSuggestion] { [] }
    func discoverRooms(
        mode: TradeRoomDiscoveryMode,
        scope: TradeRoomDiscoveryScope,
        limit: Int
    ) async throws -> [ExploreRoomSuggestion] { [] }
    func searchRooms(query: String, limit: Int) async throws -> [ExploreRoomSuggestion] { [] }
    func tradeRoomsHomeBootstrap(
        scope: TradeRoomDiscoveryScope,
        limit: Int,
        suggestedCursor: String?,
        popularCursor: String?,
        category: TradeRoomCategory?
    ) async throws -> TradeRoomsHomeBootstrap {
        _ = (suggestedCursor, popularCursor, category)
        return TradeRoomsFixtures.homeBootstrap(scope: scope)
    }
}

private struct TradeRoomsHomeBootstrapExploreRepository: ExploreRepository {
    let yourRooms: [ExploreRoomSuggestion]
    let popular: [ExploreRoomSuggestion]

    func discoverableProfiles(page: PageRequest) async throws -> CursorPage<Profile> {
        CursorPage(items: [], nextCursor: nil)
    }

    func socialCounts(for profileIDs: [ProfileID]) async throws -> ExploreSocialCounts { .empty }
    func tradeActivitySummaries(limit: Int) async throws -> [ProfileID: ExploreTraderRanking.TradeSummary] { [:] }
    func popularRooms(limit: Int) async throws -> [ExploreRoomSuggestion] { popular }
    func discoverRooms(
        mode: TradeRoomDiscoveryMode,
        scope: TradeRoomDiscoveryScope,
        limit: Int
    ) async throws -> [ExploreRoomSuggestion] { [] }
    func searchRooms(query: String, limit: Int) async throws -> [ExploreRoomSuggestion] { [] }
    func tradeRoomsHomeBootstrap(
        scope: TradeRoomDiscoveryScope,
        limit: Int,
        suggestedCursor: String?,
        popularCursor: String?,
        category: TradeRoomCategory?
    ) async throws -> TradeRoomsHomeBootstrap {
        _ = suggestedCursor
        _ = popularCursor
        let scopedPopular: [ExploreRoomSuggestion]
        if let category {
            scopedPopular = popular.filter { $0.category == category }
        } else {
            scopedPopular = popular
        }
        return TradeRoomsHomeBootstrap(
            viewerID: nil,
            scope: scope,
            yourRooms: yourRooms,
            suggested: [],
            popular: scopedPopular,
            suggestedNextCursor: nil,
            popularNextCursor: nil
        )
    }
}

private final class TradeRoomsRecordingCategoryExploreRepository: ExploreRepository, @unchecked Sendable {
    private let lock = NSLock()
    private(set) var lastRequestedCategory: TradeRoomCategory?

    func discoverableProfiles(page: PageRequest) async throws -> CursorPage<Profile> {
        CursorPage(items: [], nextCursor: nil)
    }

    func socialCounts(for profileIDs: [ProfileID]) async throws -> ExploreSocialCounts { .empty }
    func tradeActivitySummaries(limit: Int) async throws -> [ProfileID: ExploreTraderRanking.TradeSummary] { [:] }
    func popularRooms(limit: Int) async throws -> [ExploreRoomSuggestion] { [] }
    func discoverRooms(
        mode: TradeRoomDiscoveryMode,
        scope: TradeRoomDiscoveryScope,
        limit: Int
    ) async throws -> [ExploreRoomSuggestion] { [] }
    func searchRooms(query: String, limit: Int) async throws -> [ExploreRoomSuggestion] { [] }
    func tradeRoomsHomeBootstrap(
        scope: TradeRoomDiscoveryScope,
        limit: Int,
        suggestedCursor: String?,
        popularCursor: String?,
        category: TradeRoomCategory?
    ) async throws -> TradeRoomsHomeBootstrap {
        _ = (scope, limit, suggestedCursor, popularCursor)
        lock.lock()
        lastRequestedCategory = category
        lock.unlock()
        return TradeRoomsHomeBootstrap(
            viewerID: nil,
            scope: scope,
            yourRooms: [],
            suggested: [],
            popular: [],
            suggestedNextCursor: nil,
            popularNextCursor: nil
        )
    }
}

private struct TradeRoomsFilteringExploreRepository: ExploreRepository {
    let rooms: [ExploreRoomSuggestion]

    func discoverableProfiles(page: PageRequest) async throws -> CursorPage<Profile> {
        CursorPage(items: [], nextCursor: nil)
    }

    func socialCounts(for profileIDs: [ProfileID]) async throws -> ExploreSocialCounts { .empty }
    func tradeActivitySummaries(limit: Int) async throws -> [ProfileID: ExploreTraderRanking.TradeSummary] { [:] }
    func popularRooms(limit: Int) async throws -> [ExploreRoomSuggestion] { rooms }
    func discoverRooms(
        mode: TradeRoomDiscoveryMode,
        scope: TradeRoomDiscoveryScope,
        limit: Int
    ) async throws -> [ExploreRoomSuggestion] {
        let filtered: [ExploreRoomSuggestion]
        switch scope {
        case .all, .yourRooms, .popular, .favorites: filtered = rooms
        case .official: filtered = rooms.filter(\.isOfficial)
        case .community: filtered = rooms.filter { !$0.isOfficial }
        }
        return Array(filtered.prefix(limit))
    }
    func searchRooms(query: String, limit: Int) async throws -> [ExploreRoomSuggestion] { [] }
    func tradeRoomsHomeBootstrap(
        scope: TradeRoomDiscoveryScope,
        limit: Int,
        suggestedCursor: String?,
        popularCursor: String?,
        category: TradeRoomCategory?
    ) async throws -> TradeRoomsHomeBootstrap {
        _ = suggestedCursor
        _ = popularCursor
        let popularOrdered = TradeRoomDiscoveryMemberCountSort.sorted(rooms)
        return TradeRoomsHomeBootstrap(
            viewerID: nil,
            scope: scope,
            yourRooms: [],
            suggested: rooms,
            popular: popularOrdered
        )
    }
}

private struct TradeRoomsStubSession: SessionProviding {
    let userID: String?
    var currentUserID: UserID? {
        get async {
            guard let userID else { return nil }
            return UserID(userID)
        }
    }

    var accessToken: String? {
        get async { userID == nil ? nil : "test-token" }
    }
}

private struct TradeRoomsStubProfileRepository: ProfileRepository {
    func currentUser() async throws -> User {
        User(id: UserID(TradeRoomsFixtures.viewerID.rawValue), email: nil, createdAt: .now)
    }

    func profile(id: ProfileID) async throws -> Profile {
        FollowListFixtures.profile(id: id) ?? Profile(
            id: id,
            userID: UserID(id.rawValue),
            username: id.rawValue,
            displayName: id.rawValue,
            bio: nil,
            avatar: nil,
            traderType: nil,
            tradingStyle: nil,
            primaryMarket: nil,
            startedTradingAt: nil,
            isPrivate: false,
            isCreator: false,
            createdAt: .now
        )
    }

    func profile(username: String) async throws -> Profile {
        try await profile(id: ProfileID(username))
    }

    func updateProfile(_ profile: Profile) async throws -> Profile { profile }

    func stats(for profileID: ProfileID) async throws -> ProfileStats {
        ProfileStats(
            profileID: profileID,
            followerCount: 0,
            followingCount: 0,
            postCount: 0,
            tradeCount: 0,
            publicTradeCount: 0
        )
    }

    func wallPosts(for profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Post> {
        CursorPage(items: [], nextCursor: nil)
    }

    func wallPost(id: PostID) async throws -> Post {
        throw AppError.unknown(message: "not found")
    }

    func followState(from viewer: ProfileID, to target: ProfileID) async throws -> FollowState { .none }
    func follow(from viewer: ProfileID, to target: ProfileID) async throws {}
    func unfollow(from viewer: ProfileID, to target: ProfileID) async throws {}
    func followers(of profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Profile> {
        CursorPage(items: [], nextCursor: nil)
    }
    func following(of profileID: ProfileID, page: PageRequest) async throws -> CursorPage<Profile> {
        CursorPage(items: [], nextCursor: nil)
    }
    func creator(for profileID: ProfileID) async throws -> Creator? { nil }
}

private struct TradeRoomsStubMessageRepository: MessageRepository {
    func conversations(page: PageRequest) async throws -> ConversationListResult {
        ConversationListResult(items: [], nextCursor: nil, embeddedProfiles: [])
    }

    func conversation(id: ConversationID) async throws -> Conversation {
        throw AppError.domain(.notFound(entity: "conversation", id: id.rawValue))
    }

    func messages(in conversationID: ConversationID, page: PageRequest) async throws -> CursorPage<Message> {
        CursorPage(items: [], nextCursor: nil)
    }

    func send(_ message: Message) async throws -> Message { message }
    func markRead(conversationID: ConversationID) async throws {}
    func markUnread(conversationID: ConversationID) async throws {}
    func createConversation(participantIDs: [ProfileID]) async throws -> Conversation {
        throw AppError.notImplemented(feature: "createConversation")
    }

    func findExistingDirectConversationID(
        viewerID: ProfileID,
        recipientID: ProfileID
    ) async throws -> ConversationID? {
        nil
    }

    func usersHaveActiveBlock(viewerID: ProfileID, otherID: ProfileID) async -> Bool {
        false
    }

    func createDirectConversation(viewerID: ProfileID, recipient: Profile) async throws -> Conversation {
        throw AppError.notImplemented(feature: "createDirectConversation")
    }

    func createGroupConversation(
        viewerID: ProfileID,
        recipients: [Profile],
        name: String?
    ) async throws -> Conversation {
        throw AppError.notImplemented(feature: "createGroupConversation")
    }

    func deleteConversation(id: ConversationID) async throws {}

    func deleteMessageForEveryone(_ messageID: MessageID, in conversationID: ConversationID) async throws {}

    func setConversationNotificationsEnabled(
        conversationID: ConversationID,
        enabled: Bool
    ) async throws {}
}

private struct DiskNavigationRoomRepository: RoomRepository, Sendable {
    let roomID: RoomID
    let viewerID: ProfileID
    private let fallback = TradeRoomsStubRoomRepository()

    func room(id: RoomID) async throws -> TradeRoom {
        if id == roomID {
            return TradeRoom(
                id: roomID,
                ownerProfileID: viewerID,
                name: "Disk Nav Room",
                slug: "disk-nav-room",
                description: nil,
                image: nil,
                memberCount: 4,
                showsOnProfile: true,
                createdAt: .now
            )
        }
        return try await fallback.room(id: id)
    }

    func rooms(for profileID: ProfileID, page: PageRequest) async throws -> CursorPage<TradeRoom> {
        try await fallback.rooms(for: profileID, page: page)
    }

    func memberRooms(for profileID: ProfileID, page: PageRequest) async throws -> CursorPage<TradeRoom> {
        try await fallback.memberRooms(for: profileID, page: page)
    }

    func activeMemberCounts(for roomIDs: [RoomID]) async throws -> [RoomID: Int] {
        try await fallback.activeMemberCounts(for: roomIDs)
    }

    func activeMembers(roomID: RoomID, ownerProfileID: ProfileID) async throws -> [RoomManagedMember] {
        try await fallback.activeMembers(roomID: roomID, ownerProfileID: ownerProfileID)
    }

    func unreadCounts(for roomIDs: [RoomID]) async throws -> [RoomID: Int] {
        try await fallback.unreadCounts(for: roomIDs)
    }

    func markRead(roomID: RoomID) async throws {
        try await fallback.markRead(roomID: roomID)
    }

    func channels(roomID: RoomID) async throws -> [RoomChannel] {
        [
            RoomChannel(
                id: RoomChannelID("\(roomID.rawValue)-general"),
                roomID: roomID,
                name: "general",
                position: 0,
                allowMembersChat: true
            ),
            RoomChannel(
                id: RoomChannelID("\(roomID.rawValue)-trades"),
                roomID: roomID,
                name: "trades",
                position: 1,
                allowMembersChat: true
            ),
        ]
    }

    func membership(roomID: RoomID, profileID: ProfileID) async throws -> RoomMembership? {
        RoomMembership(
            roomID: roomID,
            profileID: profileID,
            role: .member,
            joinedAt: .now,
            notificationsEnabled: true
        )
    }

    func join(roomID: RoomID, profileID: ProfileID) async throws -> RoomMembership {
        try await membership(roomID: roomID, profileID: profileID)!
    }

    func leave(roomID: RoomID, profileID: ProfileID) async throws {}

    func messages(roomID: RoomID, page: PageRequest) async throws -> CursorPage<RoomMessage> {
        try await messages(roomID: roomID, channel: nil, page: page)
    }

    func messages(
        roomID: RoomID,
        channel: RoomChannel?,
        page: PageRequest
    ) async throws -> CursorPage<RoomMessage> {
        guard roomID == self.roomID, let channel else {
            return try await fallback.messages(roomID: roomID, channel: channel, page: page)
        }
        let deskChannel = TradeRoomsFixtures.channels(roomID: TradeRoomsFixtures.deskRoomID)
            .first { $0.name.lowercased() == channel.name.lowercased() }?.id
        let items = TradeRoomsFixtures.messages(
            roomID: TradeRoomsFixtures.deskRoomID,
            viewerID: viewerID,
            channelID: deskChannel
        )
        return CursorPage(items: items, nextCursor: nil)
    }

    func roomMessage(roomID: RoomID, messageID: RoomMessageID) async throws -> RoomMessage? {
        try await fallback.roomMessage(roomID: roomID, messageID: messageID)
    }

    func send(_ message: RoomMessage) async throws -> RoomMessage { message }

    func insertMessageReaction(
        roomID: RoomID,
        messageID: RoomMessageID,
        userID: ProfileID,
        reaction: String
    ) async throws -> RoomMessageReaction {
        try await fallback.insertMessageReaction(
            roomID: roomID,
            messageID: messageID,
            userID: userID,
            reaction: reaction
        )
    }

    func deleteMessageReaction(id: String) async throws {
        try await fallback.deleteMessageReaction(id: id)
    }

    func moderate(
        roomID: RoomID,
        messageID: RoomMessageID?,
        targetProfileID: ProfileID?,
        action: RoomModerationAction
    ) async throws {
        try await fallback.moderate(
            roomID: roomID,
            messageID: messageID,
            targetProfileID: targetProfileID,
            action: action
        )
    }
}

private final class LeaveRejoinLifecycleStubRepository: RoomRepository, @unchecked Sendable {
    let roomID: RoomID
    let viewerID: ProfileID
    var isActive = true

    init(roomID: RoomID, viewerID: ProfileID) {
        self.roomID = roomID
        self.viewerID = viewerID
    }

    func room(id: RoomID) async throws -> TradeRoom {
        TradeRoom(
            id: roomID,
            ownerProfileID: ProfileID("owner"),
            name: "Lifecycle",
            slug: roomID.rawValue,
            description: nil,
            image: nil,
            memberCount: 2,
            showsOnProfile: true,
            createdAt: .now
        )
    }
    func rooms(for profileID: ProfileID, page: PageRequest) async throws -> CursorPage<TradeRoom> {
        CursorPage(items: [], nextCursor: nil)
    }
    func memberRooms(for profileID: ProfileID, page: PageRequest) async throws -> CursorPage<TradeRoom> {
        CursorPage(items: [], nextCursor: nil)
    }
    func activeMemberCounts(for roomIDs: [RoomID]) async throws -> [RoomID: Int] { [:] }
    func activeMembers(roomID: RoomID, ownerProfileID: ProfileID) async throws -> [RoomManagedMember] { [] }
    func unreadCounts(for roomIDs: [RoomID]) async throws -> [RoomID: Int] { [:] }
    func lastMessageActivity(for roomIDs: [RoomID]) async throws -> [RoomID: Date] { [:] }
    func markRead(roomID: RoomID) async throws {}
    func channels(roomID: RoomID) async throws -> [RoomChannel] {
        [
            RoomChannel(
                id: RoomChannelID("general"),
                roomID: roomID,
                name: "general",
                position: 0,
                allowMembersChat: true
            ),
        ]
    }
    func isViewerBanned(from roomID: RoomID, profileID: ProfileID) async throws -> Bool { false }
    func membership(roomID: RoomID, profileID: ProfileID) async throws -> RoomMembership? {
        guard isActive, roomID == self.roomID, profileID == viewerID else { return nil }
        return RoomMembership(
            roomID: roomID,
            profileID: profileID,
            role: .member,
            joinedAt: .now,
            notificationsEnabled: true
        )
    }
    func join(roomID: RoomID, profileID: ProfileID) async throws -> RoomMembership {
        guard roomID == self.roomID, profileID == viewerID else {
            throw AppError.network(.validation(statusCode: nil, message: "Could not confirm room membership."))
        }
        isActive = true
        return try await membership(roomID: roomID, profileID: profileID)!
    }
    func leave(roomID: RoomID, profileID: ProfileID) async throws {
        guard roomID == self.roomID, profileID == viewerID else { return }
        isActive = false
    }
    func messages(roomID: RoomID, page: PageRequest) async throws -> CursorPage<RoomMessage> {
        CursorPage(items: [], nextCursor: nil)
    }
    func messages(
        roomID: RoomID,
        channel: RoomChannel?,
        page: PageRequest
    ) async throws -> CursorPage<RoomMessage> {
        CursorPage(items: [], nextCursor: nil)
    }
    func roomMessage(roomID: RoomID, messageID: RoomMessageID) async throws -> RoomMessage? { nil }
    func send(_ message: RoomMessage) async throws -> RoomMessage {
        guard try await membership(roomID: message.roomID, profileID: message.senderProfileID) != nil else {
            throw AppError.network(.forbidden)
        }
        return message
    }
    func deleteMessage(roomID: RoomID, messageID: RoomMessageID) async throws {}
    func insertMessageReaction(
        roomID: RoomID,
        messageID: RoomMessageID,
        userID: ProfileID,
        reaction: String
    ) async throws -> RoomMessageReaction {
        RoomMessageReaction(id: "r", messageID: messageID, userID: userID, reaction: reaction)
    }
    func deleteMessageReaction(id: String) async throws {}
    func moderate(
        roomID: RoomID,
        messageID: RoomMessageID?,
        targetProfileID: ProfileID?,
        action: RoomModerationAction
    ) async throws {}
    func requestJoin(roomID: RoomID) async throws -> TradeRoomJoinRequestState { .pending }
    func viewerJoinRequest(roomID: RoomID) async throws -> TradeRoomJoinRequestState? { nil }
    func setRoomFavorited(roomID: RoomID, profileID: ProfileID, favorited: Bool) async throws {}
    func favoritedRoomIDs(for profileID: ProfileID) async throws -> Set<RoomID> { [] }
}

private struct JoinFailsAfterWriteStubRepository: RoomRepository {
    func room(id: RoomID) async throws -> TradeRoom {
        TradeRoom(
            id: id,
            ownerProfileID: ProfileID("owner"),
            name: "Room",
            slug: id.rawValue,
            description: nil,
            image: nil,
            memberCount: 0,
            showsOnProfile: true,
            createdAt: .now
        )
    }
    func rooms(for profileID: ProfileID, page: PageRequest) async throws -> CursorPage<TradeRoom> {
        CursorPage(items: [], nextCursor: nil)
    }
    func memberRooms(for profileID: ProfileID, page: PageRequest) async throws -> CursorPage<TradeRoom> {
        CursorPage(items: [], nextCursor: nil)
    }
    func activeMemberCounts(for roomIDs: [RoomID]) async throws -> [RoomID: Int] { [:] }
    func activeMembers(roomID: RoomID, ownerProfileID: ProfileID) async throws -> [RoomManagedMember] { [] }
    func unreadCounts(for roomIDs: [RoomID]) async throws -> [RoomID: Int] { [:] }
    func lastMessageActivity(for roomIDs: [RoomID]) async throws -> [RoomID: Date] { [:] }
    func markRead(roomID: RoomID) async throws {}
    func channels(roomID: RoomID) async throws -> [RoomChannel] { [] }
    func isViewerBanned(from roomID: RoomID, profileID: ProfileID) async throws -> Bool { false }
    func membership(roomID: RoomID, profileID: ProfileID) async throws -> RoomMembership? { nil }
    func join(roomID: RoomID, profileID: ProfileID) async throws -> RoomMembership {
        throw AppError.network(
            .validation(
                statusCode: nil,
                message: "Could not confirm room membership. You may not be allowed to join this room."
            )
        )
    }
    func leave(roomID: RoomID, profileID: ProfileID) async throws {}
    func messages(roomID: RoomID, page: PageRequest) async throws -> CursorPage<RoomMessage> {
        CursorPage(items: [], nextCursor: nil)
    }
    func messages(
        roomID: RoomID,
        channel: RoomChannel?,
        page: PageRequest
    ) async throws -> CursorPage<RoomMessage> {
        CursorPage(items: [], nextCursor: nil)
    }
    func roomMessage(roomID: RoomID, messageID: RoomMessageID) async throws -> RoomMessage? { nil }
    func send(_ message: RoomMessage) async throws -> RoomMessage { message }
    func deleteMessage(roomID: RoomID, messageID: RoomMessageID) async throws {}
    func insertMessageReaction(
        roomID: RoomID,
        messageID: RoomMessageID,
        userID: ProfileID,
        reaction: String
    ) async throws -> RoomMessageReaction {
        RoomMessageReaction(id: "r", messageID: messageID, userID: userID, reaction: reaction)
    }
    func deleteMessageReaction(id: String) async throws {}
    func moderate(
        roomID: RoomID,
        messageID: RoomMessageID?,
        targetProfileID: ProfileID?,
        action: RoomModerationAction
    ) async throws {}
    func requestJoin(roomID: RoomID) async throws -> TradeRoomJoinRequestState { .pending }
    func viewerJoinRequest(roomID: RoomID) async throws -> TradeRoomJoinRequestState? { nil }
    func setRoomFavorited(roomID: RoomID, profileID: ProfileID, favorited: Bool) async throws {}
    func favoritedRoomIDs(for profileID: ProfileID) async throws -> Set<RoomID> { [] }
}

private struct InactiveMembershipStubRepository: RoomRepository {
    func membership(roomID: RoomID, profileID: ProfileID) async throws -> RoomMembership? { nil }
    func room(id: RoomID) async throws -> TradeRoom {
        TradeRoom(
            id: id,
            ownerProfileID: ProfileID("owner"),
            name: "Room",
            slug: id.rawValue,
            description: nil,
            image: nil,
            memberCount: 0,
            showsOnProfile: true,
            createdAt: .now
        )
    }
    func rooms(for profileID: ProfileID, page: PageRequest) async throws -> CursorPage<TradeRoom> {
        CursorPage(items: [], nextCursor: nil)
    }
    func memberRooms(for profileID: ProfileID, page: PageRequest) async throws -> CursorPage<TradeRoom> {
        CursorPage(items: [], nextCursor: nil)
    }
    func activeMemberCounts(for roomIDs: [RoomID]) async throws -> [RoomID: Int] { [:] }
    func activeMembers(roomID: RoomID, ownerProfileID: ProfileID) async throws -> [RoomManagedMember] { [] }
    func unreadCounts(for roomIDs: [RoomID]) async throws -> [RoomID: Int] { [:] }
    func lastMessageActivity(for roomIDs: [RoomID]) async throws -> [RoomID: Date] { [:] }
    func markRead(roomID: RoomID) async throws {}
    func channels(roomID: RoomID) async throws -> [RoomChannel] { [] }
    func join(roomID: RoomID, profileID: ProfileID) async throws -> RoomMembership {
        RoomMembership(
            roomID: roomID,
            profileID: profileID,
            role: .member,
            joinedAt: .now,
            notificationsEnabled: true
        )
    }
    func leave(roomID: RoomID, profileID: ProfileID) async throws {}
    func messages(roomID: RoomID, page: PageRequest) async throws -> CursorPage<RoomMessage> {
        CursorPage(items: [], nextCursor: nil)
    }
    func messages(roomID: RoomID, channel: RoomChannel?, page: PageRequest) async throws -> CursorPage<RoomMessage> {
        CursorPage(items: [], nextCursor: nil)
    }
    func roomMessage(roomID: RoomID, messageID: RoomMessageID) async throws -> RoomMessage? { nil }
    func send(_ message: RoomMessage) async throws -> RoomMessage { message }
    func deleteMessage(roomID: RoomID, messageID: RoomMessageID) async throws {}
    func insertMessageReaction(
        roomID: RoomID,
        messageID: RoomMessageID,
        userID: ProfileID,
        reaction: String
    ) async throws -> RoomMessageReaction {
        RoomMessageReaction(id: "r", messageID: messageID, userID: userID, reaction: reaction)
    }
    func deleteMessageReaction(id: String) async throws {}
    func moderate(
        roomID: RoomID,
        messageID: RoomMessageID?,
        targetProfileID: ProfileID?,
        action: RoomModerationAction
    ) async throws {}
    func requestJoin(roomID: RoomID) async throws -> TradeRoomJoinRequestState { .pending }
    func viewerJoinRequest(roomID: RoomID) async throws -> TradeRoomJoinRequestState? { nil }
    func setRoomFavorited(roomID: RoomID, profileID: ProfileID, favorited: Bool) async throws {}
    func favoritedRoomIDs(for profileID: ProfileID) async throws -> Set<RoomID> { [] }
}

private struct TradeRoomsStubRoomRepository: RoomRepository {
    func room(id: RoomID) async throws -> TradeRoom {
        TradeRoomsFixtures.room(id: id) ?? TradeRoom(
            id: id,
            ownerProfileID: TradeRoomsFixtures.viewerID,
            name: "Room",
            slug: id.rawValue,
            description: nil,
            image: nil,
            memberCount: 0,
            showsOnProfile: true,
            createdAt: .now
        )
    }

    func rooms(for profileID: ProfileID, page: PageRequest) async throws -> CursorPage<TradeRoom> {
        CursorPage(items: TradeRoomsFixtures.rooms(ownerID: profileID), nextCursor: nil)
    }

    func memberRooms(for profileID: ProfileID, page: PageRequest) async throws -> CursorPage<TradeRoom> {
        CursorPage(items: TradeRoomsFixtures.rooms(ownerID: profileID), nextCursor: nil)
    }

    func activeMemberCounts(for roomIDs: [RoomID]) async throws -> [RoomID: Int] {
        Dictionary(uniqueKeysWithValues: roomIDs.map { id in
            let fixture = TradeRoomsFixtures.room(id: id)
            return (id, fixture?.memberCount ?? TradeRoomsFixtures.members(
                room: fixture ?? TradeRoom(
                    id: id,
                    ownerProfileID: TradeRoomsFixtures.viewerID,
                    name: "Room",
                    slug: id.rawValue,
                    description: nil,
                    image: nil,
                    memberCount: 0,
                    showsOnProfile: true,
                    createdAt: .now
                ),
                viewerID: TradeRoomsFixtures.viewerID
            ).count)
        })
    }

    func activeMembers(roomID: RoomID, ownerProfileID: ProfileID) async throws -> [RoomManagedMember] {
        let fixture = TradeRoomsFixtures.room(id: roomID) ?? TradeRoom(
            id: roomID,
            ownerProfileID: ownerProfileID,
            name: "Room",
            slug: roomID.rawValue,
            description: nil,
            image: nil,
            memberCount: 0,
            showsOnProfile: true,
            createdAt: .now
        )
        return TradeRoomsFixtures.members(room: fixture, viewerID: TradeRoomsFixtures.viewerID).map {
            RoomManagedMember(
                profile: $0.profile,
                role: $0.role,
                joinedAt: $0.joinedAt,
                tags: $0.tags
            )
        }
    }

    func unreadCounts(for roomIDs: [RoomID]) async throws -> [RoomID: Int] {
        MessagesInboxFixtures.roomUnread().filter { roomIDs.contains($0.key) }
    }

    func markRead(roomID: RoomID) async throws {}

    func channels(roomID: RoomID) async throws -> [RoomChannel] {
        TradeRoomsFixtures.channels(roomID: roomID)
    }

    func membership(roomID: RoomID, profileID: ProfileID) async throws -> RoomMembership? {
        RoomMembership(
            roomID: roomID,
            profileID: profileID,
            role: .member,
            joinedAt: .now,
            notificationsEnabled: true
        )
    }

    func join(roomID: RoomID, profileID: ProfileID) async throws -> RoomMembership {
        try await membership(roomID: roomID, profileID: profileID)!
    }

    func leave(roomID: RoomID, profileID: ProfileID) async throws {}

    func messages(roomID: RoomID, page: PageRequest) async throws -> CursorPage<RoomMessage> {
        try await messages(roomID: roomID, channel: nil, page: page)
    }

    func messages(
        roomID: RoomID,
        channel: RoomChannel?,
        page: PageRequest
    ) async throws -> CursorPage<RoomMessage> {
        CursorPage(
            items: TradeRoomsFixtures.messages(
                roomID: roomID,
                viewerID: TradeRoomsFixtures.viewerID,
                channelID: channel?.id
            ),
            nextCursor: nil
        )
    }

    func send(_ message: RoomMessage) async throws -> RoomMessage { message }

    func insertMessageReaction(
        roomID: RoomID,
        messageID: RoomMessageID,
        userID: ProfileID,
        reaction: String
    ) async throws -> RoomMessageReaction {
        RoomMessageReaction(
            id: "stub-\(messageID.rawValue)-\(reaction)",
            messageID: messageID,
            userID: userID,
            reaction: reaction,
            createdAt: Date()
        )
    }

    func deleteMessageReaction(id: String) async throws {}

    func moderate(
        roomID: RoomID,
        messageID: RoomMessageID?,
        targetProfileID: ProfileID?,
        action: RoomModerationAction
    ) async throws {}
}

private struct TradeRoomsStubUploadService: UploadService {
    func upload(_ request: UploadRequest) async throws -> MediaReference {
        MediaReference(id: request.path, kind: .image, altText: nil)
    }
}

private struct TradeRoomsStubObjectStorage: ObjectStorageProviding {
    func upload(bucket: String, path: String, data: Data, contentType: String, cacheControl: String? = nil) async throws -> String {
        path
    }

    func download(bucket: String, path: String) async throws -> Data {
        Data()
    }

    func delete(bucket: String, path: String) async throws {}

    func publicURL(bucket: String, path: String) -> URL? {
        URL(string: "https://example.com/\(bucket)/\(path)")
    }

    func signedURL(bucket: String, path: String, expiresIn: Int) async throws -> URL {
        try await ObjectStorageTestSupport.signedURL(
            bucket: bucket,
            path: path,
            publicURL: publicURL(bucket: bucket, path: path)
        )
    }
}
