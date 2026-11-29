import SwiftUI
import UIKit

/// Trade Room workspace, compact header + channel switcher + DM-style conversation.
struct RoomConversationView: View {
    @State private var viewModel: RoomConversationViewModel
    @State private var contentRevealed = false
    @State private var appliedScrollCommandGeneration: UInt64 = 0
    @State private var initialScrollRetryTask: Task<Void, Never>?
    @State private var settlingStabilityTask: Task<Void, Never>?
    @State private var lastScrollContentHeight: CGFloat = 0
    @State private var lastScrollSample: ConversationThreadScrollSupport.LayoutSample?
    @State private var userReleasedInitialPin = false
    @State private var threadScrollViewportHeight: CGFloat = 0
    @State private var actionMenuMessageID: MessageID?
    @State private var showsUnicodeEmojiPicker = false
    @State private var emojiPickerMessageID: MessageID?
    @State private var pendingPrivateTradeConfirm: Trade?
    private let imagePipeline: any ImagePipeline
    private let data: DataEnvironment?
    private let navigationCoordinator: NavigationCoordinator?
    private let navigationHost: TradeRoomNavigationHost
    /// Bumped by ``NavigationCoordinator/openExternal`` per channel focus; drives focus re-application.
    private let externalPresentationIdentity: String

    @Environment(\.themeColors) private var colors
    @Environment(\.appEnvironment) private var appEnvironment
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.tabIsActive) private var tabIsActive
    @Bindable private var liveVoiceCoordinator: RoomLiveVoiceCoordinator
    @Bindable private var broadcastCoordinator: RoomBroadcastCoordinator
    @Bindable private var roomMemberTagStore: SessionRoomMemberTagsStore
    @Bindable private var favoritesStore: TradeRoomFavoritesStore
    @Bindable private var membershipStore: TradeRoomMembershipStore
    @State private var broadcastChatUserId: String?
    @State private var broadcastChatDisplayName = "You"
    @State private var liveDeepLinkEndedNotice: String?
    @State private var fulfilledLiveWatchIntentRevision: UInt64 = 0
    @State private var navigationIntentEpoch: UInt64 = 0
    @State private var showsInviteShareSheet = false
    @State private var showsRoomNotificationSettings = false
    @State private var showsRoomSwitcher = false
    @State private var isRoomHeaderExpanded = true
    @State private var obsOwnerSheetStep: ObsOwnerSheetStep?
    @Bindable private var obsBroadcastController: TradeRoomObsBroadcastController

    @MainActor
    init(
        roomID: RoomID,
        data: DataEnvironment,
        navigationCoordinator: NavigationCoordinator? = nil,
        navigationHost: TradeRoomNavigationHost = .messages,
        externalPresentationIdentity: String = ""
    ) {
        _liveVoiceCoordinator = Bindable(wrappedValue: RoomLiveVoiceCoordinator.shared)
        _broadcastCoordinator = Bindable(wrappedValue: RoomBroadcastCoordinator.shared)
        _roomMemberTagStore = Bindable(wrappedValue: SessionRoomMemberTagsStore.shared)
        _favoritesStore = Bindable(wrappedValue: TradeRoomFavoritesStore.shared)
        _membershipStore = Bindable(wrappedValue: TradeRoomMembershipStore.shared)
        _obsBroadcastController = Bindable(wrappedValue: TradeRoomObsBroadcastController.shared)
        self.externalPresentationIdentity = externalPresentationIdentity
        _viewModel = State(
            initialValue: RoomConversationViewModel(
                roomID: roomID,
                rooms: data.rooms,
                profiles: data.profiles,
                session: data.session,
                uploadService: data.uploadService,
                objectStorage: data.objectStorage,
                detailCache: data.detailCache,
                trades: data.trades,
                feed: data.feed,
                achievements: data.achievements,
                notifications: data.notifications,
                rpc: data.rpc,
                navigationCoordinator: navigationCoordinator,
                navigationHost: navigationHost,
                realtimeHub: data.realtimeHub,
                messages: data.messages
            )
        )
        self.imagePipeline = data.imagePipeline
        self.data = data
        self.navigationCoordinator = navigationCoordinator
        self.navigationHost = navigationHost
    }

    @MainActor
    init(viewModel: RoomConversationViewModel, imagePipeline: any ImagePipeline) {
        _liveVoiceCoordinator = Bindable(wrappedValue: RoomLiveVoiceCoordinator.shared)
        _broadcastCoordinator = Bindable(wrappedValue: RoomBroadcastCoordinator.shared)
        _roomMemberTagStore = Bindable(wrappedValue: SessionRoomMemberTagsStore.shared)
        _favoritesStore = Bindable(wrappedValue: TradeRoomFavoritesStore.shared)
        _membershipStore = Bindable(wrappedValue: TradeRoomMembershipStore.shared)
        _obsBroadcastController = Bindable(wrappedValue: TradeRoomObsBroadcastController.shared)
        _viewModel = State(initialValue: viewModel)
        self.imagePipeline = imagePipeline
        self.data = nil
        self.navigationCoordinator = nil
        self.navigationHost = .messages
        self.externalPresentationIdentity = ""
    }

    var body: some View {
        conversationRoot
    }

    private var conversationRoot: some View {
        let _ = membershipStore.revision
        return conversationWithBroadcastLifecycle(
            conversationWithRuntimeEffects(
                conversationWithDialogs(
                    conversationWithPresentationSheets(
                        conversationWithNavigationChrome(conversationMainColumn)
                    )
                )
            )
        )
    }

    @ViewBuilder
    private func conversationWithNavigationChrome<Content: View>(_ content: Content) -> some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            .syncTradeRoomSessionChromeEmbedding(tabIsActive: tabIsActive)
            .experienceScreenBackground(fillsContentArea: false)
            .experienceNavigationTitle(viewModel.title)
            .experienceChevronOnlyBackNavigationChrome()
            .conversationThreadInteractiveContentPopIfAvailable()
            .toolbar(.hidden, for: .tabBar)
            .toolbar { conversationNavigationToolbarContent }
    }

    @ViewBuilder
    private func conversationWithPresentationSheets<Content: View>(_ content: Content) -> some View {
        content
            .fullScreenCover(isPresented: $showsUnicodeEmojiPicker) {
                UnicodeEmojiPickerSheet { emoji in
                    if let messageID = emojiPickerMessageID {
                        Task { await viewModel.toggleReaction(messageID: messageID, emoji: emoji) }
                    }
                    showsUnicodeEmojiPicker = false
                    emojiPickerMessageID = nil
                }
            }
            .sheet(isPresented: $showsInviteShareSheet) {
                if let room = viewModel.room,
                   let inviteURL = RoomInfoViewModel.inviteURL(slug: room.slug, roomID: room.id) {
                    TradeRoomInviteActivityShareSheet(items: [inviteURL])
                }
            }
            .sheet(isPresented: $showsRoomNotificationSettings) {
                roomNotificationSettingsSheet
            }
            .modifier(
                RoomObsOwnerSheetModifier(
                    step: $obsOwnerSheetStep,
                    roomID: viewModel.roomID,
                    roomTitle: viewModel.room?.name ?? "Trade Room",
                    controller: obsBroadcastController,
                    broadcastCoordinator: broadcastCoordinator,
                    imagePipeline: imagePipeline,
                    chatUserId: broadcastChatUserId,
                    chatDisplayName: broadcastChatDisplayName
                )
            )
            .sheet(isPresented: $viewModel.showsTradePicker) {
                TradeSharePickerSheet(
                    trades: viewModel.tradePickerTrades,
                    imagePipeline: imagePipeline,
                    isLoading: viewModel.isLoadingTradePicker,
                    title: "Attach Trade",
                    onSelect: { trade in
                        if trade.visibility == .private {
                            pendingPrivateTradeConfirm = trade
                        } else {
                            viewModel.stageSharedTrade(trade)
                        }
                    },
                    onClose: { viewModel.showsTradePicker = false }
                )
                .task { await viewModel.loadTradePickerIfNeeded() }
            }
            .alert(
                "Attach private trade?",
                isPresented: Binding(
                    get: { pendingPrivateTradeConfirm != nil },
                    set: { if !$0 { pendingPrivateTradeConfirm = nil } }
                )
            ) {
                Button("Attach") {
                    if let trade = pendingPrivateTradeConfirm {
                        viewModel.stageSharedTrade(trade)
                    }
                    pendingPrivateTradeConfirm = nil
                }
                Button("Cancel", role: .cancel) {
                    pendingPrivateTradeConfirm = nil
                }
            } message: {
                Text(CommentTradeShareSupport.privateAttachmentDisclaimer)
            }
            .sheet(isPresented: $viewModel.showsActivePresenceSheet) {
                RoomActivePresenceSheet(
                    members: viewModel.activePresenceMembers,
                    imagePipeline: imagePipeline,
                    onSelectProfile: { profileID in
                        viewModel.closeActivePresence()
                        viewModel.openProfile(profileID)
                    },
                    onClose: { viewModel.closeActivePresence() }
                )
            }
            .sheet(item: $viewModel.managedMemberSheetItem) { member in
                RoomMemberManagementSheet(
                    member: member,
                    imagePipeline: imagePipeline,
                    canRemove: false,
                    canBan: viewModel.canBanMember(member),
                    onViewProfile: {
                        viewModel.managedMemberSheetItem = nil
                        viewModel.openProfile(member.id)
                    },
                    onRemove: {
                        viewModel.managedMemberSheetItem = nil
                        viewModel.requestMemberAction(.remove(member.id))
                    },
                    onBan: {
                        viewModel.managedMemberSheetItem = nil
                        viewModel.requestMemberAction(.ban(member.id))
                    },
                    onDismiss: { viewModel.managedMemberSheetItem = nil }
                )
            }
    }

    @ViewBuilder
    private var roomNotificationSettingsSheet: some View {
        if let viewerID = viewModel.viewerID,
           let rooms = data?.rooms
        {
            RoomNotificationSettingsView(
                viewModel: RoomNotificationSettingsViewModel(
                    roomID: viewModel.activeRoomID,
                    roomName: viewModel.title,
                    channels: viewModel.channels,
                    viewerID: viewerID,
                    rooms: rooms,
                    inboxStore: MessagesInboxStore.shared,
                    membership: viewModel.membership
                )
            )
            .onDisappear {
                if let snapshot = TradeRoomNotificationPreferencesStore.shared.snapshot(
                    for: viewModel.activeRoomID
                ) {
                    viewModel.applyUpdatedRoomNotificationLevel(snapshot.roomNotificationsEnabled)
                }
            }
        }
    }

    private var deleteMessageAlertTitle: String {
        if viewModel.pendingDeleteMessage.map({ viewModel.isOwnerModerationDelete($0) }) == true {
            return "Delete this member's message?"
        }
        return "Delete Message?"
    }

    private var memberModerationErrorPresented: Binding<Bool> {
        Binding(
            get: { viewModel.memberModerationErrorMessage != nil },
            set: { if !$0 { viewModel.memberModerationErrorMessage = nil } }
        )
    }

    private var membershipMutationErrorPresented: Binding<Bool> {
        Binding(
            get: { viewModel.membershipMutationErrorMessage != nil },
            set: { if !$0 { viewModel.membershipMutationErrorMessage = nil } }
        )
    }

    @ViewBuilder
    private func conversationWithDialogs<Content: View>(_ content: Content) -> some View {
        content
            .alert(
                deleteMessageAlertTitle,
                isPresented: $viewModel.showsDeleteMessageConfirmation
            ) {
                Button("Delete", role: .destructive) {
                    Task { await viewModel.confirmDeleteMessage() }
                }
                Button("Cancel", role: .cancel) {
                    viewModel.cancelDeleteMessage()
                }
            } message: {
                deleteMessageAlertMessage
            }
            .roomMemberModerationConfirmations(
                showsRemoveConfirmation: $viewModel.showsMemberActionConfirmation,
                showsBanConfirmation: $viewModel.showsBanMemberConfirmation,
                removeDialogTitle: conversationMemberActionDialogTitle,
                onConfirmRemove: { Task { await viewModel.confirmMemberAction() } },
                onConfirmBan: { Task { await viewModel.confirmMemberAction() } },
                onCancelRemove: { viewModel.pendingMemberAction = nil },
                onCancelBan: { viewModel.cancelBanMember() }
            )
            .alert(
                "Couldn't update member",
                isPresented: memberModerationErrorPresented
            ) {
                Button("OK", role: .cancel) {
                    viewModel.memberModerationErrorMessage = nil
                }
            } message: {
                Text(viewModel.memberModerationErrorMessage ?? "")
            }
            .alert(
                "Couldn't join room",
                isPresented: membershipMutationErrorPresented
            ) {
                Button("OK", role: .cancel) {
                    viewModel.membershipMutationErrorMessage = nil
                }
            } message: {
                Text(viewModel.membershipMutationErrorMessage ?? "")
            }
            .confirmationDialog(
                "Leave this Trade Room?",
                isPresented: $viewModel.showsLeaveRoomConfirmation,
                titleVisibility: .visible
            ) {
                Button("Leave Room", role: .destructive) {
                    Task { await viewModel.confirmLeaveRoom() }
                }
                Button("Cancel", role: .cancel) {
                    viewModel.cancelLeaveRoom()
                }
            } message: {
                Text("You can rejoin later if the room is still available.")
            }
    }

    @ViewBuilder
    private var deleteMessageAlertMessage: some View {
        if let pending = viewModel.pendingDeleteMessage, viewModel.isOwnerModerationDelete(pending) {
            Text("This message will be permanently removed for everyone in this Trade Room.")
        } else {
            Text("This message will be removed for everyone in this Trade Room.")
        }
    }

    @ViewBuilder
    private func conversationWithRuntimeEffects<Content: View>(_ content: Content) -> some View {
        content
            .onChange(of: roomMemberTagStore.revision) { _, _ in
                viewModel.noteMemberTagsDidChange()
            }
            .experienceDetailEntry(revealed: contentRevealed, reduceMotion: reduceMotion)
            .onAppear {
                guard !contentRevealed else { return }
                ExperienceMotion.withAnimation(
                    ExperienceMotion.navigation,
                    reduceMotion: reduceMotion
                ) {
                    contentRevealed = true
                }
            }
            .onChange(of: viewModel.activeRoomID) { _, _ in
                isRoomHeaderExpanded = true
            }
            .task(id: navigationPipelineID) {
                await runConversationPresentationTask()
            }
            .onReceive(NotificationCenter.default.publisher(for: .roomNavigationFocusDidSeed)) { note in
                handleRoomNavigationFocusSeed(note)
            }
            .onReceive(NotificationCenter.default.publisher(for: .tradeRoomMembershipDidChange)) { note in
                let changed = note.object as? RoomID
                viewModel.noteMembershipStoreDidChange(for: changed)
            }
            .onDisappear {
                viewModel.stopRealtime()
                // Ends conversation discovery polling only; watch-session interactive polling continues.
                broadcastCoordinator.stopPolling()
                liveVoiceCoordinator.stopGeneralVoicePresencePolling(for: viewModel.roomID)
            }
            .task(id: viewModel.activeRoomID) {
                await runActiveRoomLifecycleTask()
            }
    }

    @ViewBuilder
    private func conversationWithBroadcastLifecycle<Content: View>(_ content: Content) -> some View {
        content.modifier(
            RoomConversationBroadcastLifecycleModifier(
                viewModel: viewModel,
                tryOpenLiveBroadcast: { await tryOpenLiveBroadcastFromNavigationIfReady() },
                handleWillEnterForeground: handleWillEnterForeground,
                reloadRoomMetadata: { await viewModel.reloadRoomMetadataIfNeeded() },
                reloadChannels: { await viewModel.reloadChannelsIfNeeded() }
            )
        )
    }

    private func runConversationPresentationTask() async {
        RoomNotificationNavigationTrace.event(
            .init(
                stage: "view.presentationTask",
                roomID: viewModel.roomID.rawValue,
                presentationID: externalPresentationIdentity.isEmpty ? nil : externalPresentationIdentity,
                selectedChannelID: viewModel.selectedChannelID?.rawValue,
                vmIdentity: ObjectIdentifier(viewModel),
                detail: "load+intent revision=\(navigationIntentEpoch)"
            )
        )
        resetInitialScrollSessionState()
        viewModel.loadIfNeeded()
        viewModel.resumeRealtimeIfNeeded()
        viewModel.applyNavigationIntentIfNeeded()
        if let explore = data?.explore {
            await viewModel.prefetchYourRoomsForSwitcher(explore: explore)
        }
    }

    private func handleRoomNavigationFocusSeed(_ note: Notification) {
        guard let seededRoom = note.object as? RoomID else { return }
        guard RoomNavigationFocusStore.shared.sameRoom(seededRoom, viewModel.roomID) else { return }
        navigationIntentEpoch = RoomNavigationFocusStore.shared.intentRevision(
            for: viewModel.roomID,
            resolvedRoomID: viewModel.room?.id
        )
        viewModel.applyNavigationIntentIfNeeded()
        Task { await tryOpenLiveBroadcastFromNavigationIfReady() }
    }

    private func runActiveRoomLifecycleTask() async {
        liveVoiceCoordinator.startGeneralVoicePresencePolling(for: viewModel.activeRoomID)
        broadcastCoordinator.startPolling(
            roomID: viewModel.activeRoomID,
            roomTitle: viewModel.room?.name
        )
        if let data {
            let profileID = await data.session.currentUserID.map {
                ProfileID(rawValue: $0.rawValue)
            }
            broadcastCoordinator.setInteractiveViewerProfileID(profileID)
            broadcastChatUserId = profileID?.rawValue
            let authUserId = await data.session.currentUserID.map(\.rawValue)
            obsBroadcastController.configure(
                viewerUserId: authUserId,
                transport: data.supabase.transport
            )
            obsBroadcastController.noteHostContext(
                roomID: viewModel.activeRoomID,
                roomTitle: viewModel.room?.name
            )
        }
        await broadcastCoordinator.refreshStatus(roomID: viewModel.activeRoomID)
        await tryOpenLiveBroadcastFromNavigationIfReady()
    }

    private var conversationMainColumn: some View {
        VStack(spacing: 0) {
            if let room = viewModel.room, viewModel.showsRoomChrome {
                roomChromeStack(for: room)
            }
            content
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            if let deleteErrorMessage = viewModel.deleteErrorMessage {
                Text(deleteErrorMessage)
                    .experienceStyle(.caption, color: colors.error)
                    .padding(.horizontal, ExperienceSpacing.md)
                    .padding(.vertical, ExperienceSpacing.xs)
            }
            RoomConversationSessionChrome(
                broadcastCoordinator: broadcastCoordinator,
                liveVoiceCoordinator: liveVoiceCoordinator
            )
            conversationComposerArea
        }
    }

    @ViewBuilder
    private func roomChromeStack(for room: TradeRoom) -> some View {
        Group {
            if isRoomHeaderExpanded {
                header(for: room)
                if viewModel.showsActivePresence {
                    RoomActivePresenceBar(
                        members: viewModel.activePresenceMembers,
                        imagePipeline: imagePipeline,
                        onTap: { viewModel.openActivePresence() }
                    )
                }
                roomLiveControls(for: room)
                if let liveDeepLinkEndedNotice {
                    Text(liveDeepLinkEndedNotice)
                        .font(.system(.caption, design: .rounded))
                        .foregroundStyle(colors.textSecondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.horizontal, ExperienceSpacing.md)
                        .padding(.bottom, ExperienceSpacing.xxs)
                }
            }
            if !viewModel.channels.isEmpty {
                RoomChannelSwitcherView(
                    channels: viewModel.channels,
                    selectedChannelID: viewModel.selectedChannelID,
                    onSelect: { viewModel.selectChannel($0) },
                    showsExpandHeaderControl: !isRoomHeaderExpanded,
                    onExpandHeader: { setRoomHeaderExpanded(true) }
                )
            }
        }
        .animation(
            ExperienceMotion.preferred(ExperienceMotion.selection, reduceMotion: reduceMotion),
            value: isRoomHeaderExpanded
        )
    }

    private func roomLiveControls(for room: TradeRoom) -> some View {
        RoomTradeRoomLiveControls(
            roomID: room.id,
            roomTitle: room.name,
            isStreamLive: broadcastCoordinator.isStreamLive(for: room.id),
            isRoomOwner: viewModel.isOwner,
            currentUserId: obsBroadcastController.viewerUserId,
            onJoinStream: {
                Task {
                    _ = await broadcastCoordinator.openLiveWatchFromNavigation(
                        roomID: room.id,
                        roomTitle: room.name
                    )
                }
            },
            onManageStream: {
                broadcastCoordinator.openObsManageStream(
                    roomID: room.id,
                    roomTitle: room.name
                )
            },
            onOpenStream: {
                broadcastCoordinator.presentViewer()
            },
            onStartStream: {
                obsOwnerSheetStep = .methodSelection
            },
            liveVoiceCoordinator: liveVoiceCoordinator,
            broadcastCoordinator: broadcastCoordinator
        )
    }

    @ViewBuilder
    private var conversationComposerArea: some View {
        if viewModel.shouldShowMessageComposer {
            VStack(spacing: 0) {
                if let target = viewModel.replyTarget {
                    MessageReplyComposerStrip(
                        authorName: target.authorName,
                        preview: target.preview,
                        onCancel: { viewModel.clearReply() }
                    )
                    .padding(.horizontal, ExperienceSpacing.xs)
                    .padding(.top, ExperienceSpacing.xxs)
                }
                if let trade = viewModel.pendingSharedTrade {
                    MessageComposerTradeStagingRow(
                        trade: trade,
                        imagePipeline: imagePipeline,
                        onRemove: { viewModel.clearPendingSharedTrade() }
                    )
                    .padding(.top, ExperienceSpacing.xxs)
                }
                MessageComposerBar(
                    draft: $viewModel.draft,
                    isSending: viewModel.isSending,
                    isEnabled: viewModel.canPostInSelectedChannel,
                    placeholder: composerPlaceholder,
                    hasStagedTrade: viewModel.pendingSharedTrade != nil,
                    onSend: {
                        Task { await viewModel.sendText() }
                    },
                    onSendImage: { image in
                        Task { await viewModel.sendImage(image) }
                    },
                    onSendVoice: { url, duration in
                        Task { await viewModel.sendVoice(localFileURL: url, duration: duration) }
                    },
                    allowsVoiceRecording: viewModel.canRecordVoiceMessages,
                    onSendTrade: {
                        viewModel.presentTradePicker()
                    }
                )
            }
        } else if viewModel.showsJoinToSendPrompt {
            joinToSendBar
        }
    }

    private var composerPlaceholder: String {
        if !viewModel.canPostInSelectedChannel {
            return "Moderators only"
        }
        if let channel = viewModel.selectedChannel {
            return "Message \(channel.displayTitle)"
        }
        return "Message the room"
    }

    private var joinToSendBar: some View {
        HStack(spacing: ExperienceSpacing.sm) {
            Text("Join this room to send messages")
                .experienceStyle(.subheadline, color: colors.secondaryText)
                .lineLimit(2)
                .frame(maxWidth: .infinity, alignment: .leading)
            Button {
                Task { await viewModel.toggleMembership() }
            } label: {
                Text(viewModel.joinButtonTitle)
                    .experienceStyle(.subheadline, color: colors.onAccent)
                    .padding(.horizontal, ExperienceSpacing.md)
                    .padding(.vertical, ExperienceSpacing.sm)
                    .background(colors.accent, in: Capsule())
            }
            .disabled(!viewModel.isJoinButtonEnabled)
            .opacity(viewModel.isJoinButtonEnabled ? 1 : 0.6)
        }
        .padding(.horizontal, ExperienceSpacing.md)
        .padding(.vertical, ExperienceSpacing.sm)
        .background(colors.elevatedSurface)
    }

    @ViewBuilder
    private var content: some View {
        switch viewModel.phase {
        case .idle, .loading:
            if viewModel.messages.isEmpty {
                ExperienceLoadingOverlay(label: "Loading room")
            } else {
                messageList
            }
        case .failed(let message):
            if viewModel.messages.isEmpty {
                ExperienceErrorState(
                    title: "Couldn't load room",
                    message: message,
                    onRetry: { viewModel.retryLoad() }
                )
            } else {
                messageList
            }
        case .loaded:
            if viewModel.showsJoinPreviewPlaceholder {
                ExperienceEmptyState(
                    icon: .rooms,
                    title: "Members only",
                    message: viewModel.joinPreviewMessage
                )
            } else if viewModel.channels.isEmpty {
                ExperienceEmptyState(
                    icon: .rooms,
                    title: "No channels yet",
                    message: "Channels for this Trade Room will appear here."
                )
            } else {
                messageList
            }
        }
    }

    private func header(for room: TradeRoom) -> some View {
        RoomConversationHeaderView(
            room: room,
            memberCountLabel: viewModel.memberCountLabel,
            joinButtonTitle: viewModel.joinButtonTitle,
            showsJoinButton: viewModel.showsJoinButton,
            isJoinEnabled: viewModel.isJoinButtonEnabled,
            isJoining: viewModel.isJoining,
            onJoinTap: {
                Task { await viewModel.toggleMembership() }
            },
            onMembersTap: { viewModel.openMembers() },
            onInfoTap: { viewModel.openRoomInfo() },
            onCollapseTap: { setRoomHeaderExpanded(false) },
            imagePipeline: imagePipeline
        )
    }

    private func setRoomHeaderExpanded(_ expanded: Bool) {
        guard isRoomHeaderExpanded != expanded else { return }
        ExperienceHaptics.play(.selection)
        ExperienceMotion.withAnimation(
            ExperienceMotion.selection,
            reduceMotion: reduceMotion
        ) {
            isRoomHeaderExpanded = expanded
        }
    }

    private func copyInviteLink(for room: TradeRoom) {
        _ = ExperienceClipboard.copy(RoomInfoViewModel.inviteLink(slug: room.slug, roomID: room.id))
        ExperienceHaptics.play(.selection)
    }

    private func createFeedPost(for room: TradeRoom) {
        ExperienceHaptics.play(.selection)
        PendingRoomShareStore.shared.stage(RoomShareAttachment(room: room))
        let coordinator = navigationCoordinator ?? appEnvironment.navigation.coordinator
        coordinator.present(fullScreen: .newPost)
    }

    private var messageList: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(spacing: ExperienceSpacing.xs) {
                    if viewModel.hasMoreOlder, viewModel.isInitialScrollConfirmed {
                        ExperienceIndeterminateProgress()
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, ExperienceSpacing.sm)
                            .onAppear {
                                Task { await viewModel.loadOlderIfNeeded() }
                            }
                    }

                    if viewModel.showsEmpty {
                        ExperienceEmptyState(
                            icon: .rooms,
                            title: "No messages yet",
                            message: "Start the conversation in \(viewModel.selectedChannel?.displayTitle ?? "this channel")."
                        )
                        .padding(.top, ExperienceSpacing.xl)
                    }

                    ForEach(viewModel.timeline) { item in
                        switch item {
                        case .daySeparator(_, let title):
                            ConversationDaySeparatorView(title: title)
                        case .message(let bubble):
                            ConversationBubbleView(
                                item: bubble,
                                peerProfile: viewModel.senderProfile(for: bubble.message.senderProfileID),
                                imagePipeline: imagePipeline,
                                feed: data?.feed,
                                objectStorage: data?.objectStorage,
                                sharedTrade: viewModel.sharedTrade(for: bubble.message),
                                sharedPost: viewModel.sharedPost(for: bubble.message),
                                sharedReel: viewModel.sharedReel(for: bubble.message),
                                sharedReelAuthor: viewModel.sharedReel(for: bubble.message)
                                    .map { viewModel.authorProfile(for: $0.authorProfileID) } ?? nil,
                                sharedAchievement: viewModel.sharedAchievement(for: bubble.message),
                                sharedAchievementAuthor: viewModel.sharedAchievement(for: bubble.message)
                                    .map { viewModel.authorProfile(for: $0.ownerProfileID) } ?? nil,
                                isSharedContentUnavailable: viewModel.isSharedContentUnavailable(bubble.message),
                                reactionConfiguration: viewModel.reactionConfiguration(for: bubble.message),
                                onLongPressForActionMenu: {
                                    actionMenuMessageID = bubble.id
                                },
                                isActionMenuAnchorActive: actionMenuMessageID == bubble.id,
                                canDelete: viewModel.canDeleteMessage(bubble),
                                deleteMenuTitle: "Delete Message",
                                onRetry: {
                                    Task { await viewModel.retry(bubble) }
                                },
                                onDelete: {
                                    viewModel.requestDeleteMessage(bubble)
                                },
                                onSharedTradeTap: { tradeID in
                                    guard let navigationCoordinator, let data else { return }
                                    #if DEBUG
                                    SharedTradeOpenDiagnostics.tapped(tradeID: tradeID)
                                    #endif
                                    let preview =
                                        viewModel.sharedTrade(for: bubble.message)
                                        ?? viewModel.sharedTrades[tradeID]
                                    navigationCoordinator.pushSharedTrade(
                                        tradeID,
                                        host: navigationHost,
                                        cache: data.detailCache,
                                        preview: preview
                                    )
                                },
                                onSharedContentTap: { reference in
                                    guard let data else { return }
                                    Task {
                                        let viewerID = await data.session.currentUserID.map {
                                            ProfileID($0.rawValue)
                                        }
                                        let context = SharedContentHydrator.Context.make(
                                            data: data,
                                            viewerID: viewerID
                                        )
                                        await SharedContentNavigation.openAsync(
                                            reference: reference,
                                            cache: data.detailCache,
                                            coordinator: navigationCoordinator,
                                            host: navigationHost,
                                            hydrationContext: context,
                                            hydrationSurface: .tradeRoom
                                        )
                                    }
                                },
                                onSharedStoryTap: { payload in
                                    guard let data else { return }
                                    StoryShareNavigation.open(
                                        payload: payload,
                                        feed: data.feed,
                                        cache: data.detailCache,
                                        coordinator: navigationCoordinator
                                    )
                                },
                                onStoryReplyTap: { payload in
                                    guard let data else { return }
                                    StoryReplyNavigation.open(
                                        payload: payload,
                                        feed: data.feed,
                                        cache: data.detailCache,
                                        coordinator: navigationCoordinator
                                    )
                                },
                                onSharedProfileTap: { payload in
                                    guard let data else { return }
                                    ProfileShareNavigation.open(
                                        payload: payload,
                                        cache: data.detailCache,
                                        coordinator: navigationCoordinator
                                    )
                                },
                                onReport: incomingRoomMessageReportAction(for: bubble),
                                replyParentPresentation: viewModel.replyParentPresentation(for: bubble.message),
                                onReplyParentTap: {
                                    if let parentID = bubble.message.replyToMessageID {
                                        viewModel.jumpToReplyParent(parentID)
                                    }
                                },
                                onSenderAvatarTap: { profileID in
                                    viewModel.openProfile(profileID)
                                }
                            )
                            .padding(
                                .top,
                                bubble.addsSenderGroupTopInset
                                    ? ExperienceSpacing.sm
                                    : (bubble.startsSenderGroup ? ExperienceSpacing.xxs : 0)
                            )
                            .padding(.bottom, bubble.startsSenderGroup ? ExperienceSpacing.xxs : 0)
                            .background {
                                if viewModel.highlightedMessageID == bubble.id {
                                    RoundedRectangle(cornerRadius: ExperienceRadius.md, style: .continuous)
                                        .fill(colors.accent.opacity(0.16))
                                        .padding(.horizontal, ExperienceSpacing.xs)
                                        .transition(.opacity)
                                }
                            }
                            .animation(
                                ExperienceMotion.preferred(ExperienceMotion.selection, reduceMotion: reduceMotion),
                                value: viewModel.highlightedMessageID
                            )
                            .id(bubble.id.rawValue)
                            .onAppear {
                                guard viewModel.isInitialScrollPinningBottom else { return }
                                guard bubble.id == viewModel.newestMessageID else { return }
                                scrollToLatest(proxy: proxy, animated: false, reason: "newest-bubble-onAppear")
                            }
                        }
                    }

                    Color.clear
                        .frame(height: 1)
                        .id(ConversationScrollAnchorID.bottom)
                        .onAppear {
                            guard viewModel.isInitialScrollPinningBottom else { return }
                            scrollToLatest(proxy: proxy, animated: false, reason: "bottom-anchor-onAppear")
                        }
                }
                .id(roomMemberTagStore.revision)
                .frame(maxWidth: .infinity)
                .padding(.vertical, ExperienceSpacing.sm)
                .conversationThreadBottomAlignedContent(viewportHeight: threadScrollViewportHeight)
                .conversationThreadDisablesSystemScrollToTop()
            }
            .conversationThreadScrollViewportReader($threadScrollViewportHeight)
            .defaultScrollAnchor(.bottom)
            .scrollDismissesKeyboard(.interactively)
            .messageBubbleActionMenuOverlay(
                activeMessageID: $actionMenuMessageID,
                menuSize: { messageID in
                    guard let bubble = viewModel.bubbleItem(for: messageID) else { return .zero }
                    let reactions = viewModel.reactionConfiguration(for: bubble.message)
                    return MessageBubbleActionMenuSupport.estimatedMenuSize(
                        emojiCount: MessageBubbleActionMenuSupport.emojiCount(
                            item: bubble,
                            reactionConfiguration: reactions
                        ),
                        actionCount: MessageBubbleActionMenuSupport.actionCount(
                            item: bubble,
                            reactionConfiguration: reactions,
                            canDeleteForMe: false,
                            canDeleteForEveryone: viewModel.canDeleteMessage(bubble),
                            onRetry: { Task { await viewModel.retry(bubble) } },
                            onManageUser: roomMessageManageAction(for: bubble),
                            onReport: incomingRoomMessageReportAction(for: bubble),
                            onReply: { () in () }
                        )
                    )
                }
            ) { messageID in
                if let bubble = viewModel.bubbleItem(for: messageID) {
                    let reactions = viewModel.reactionConfiguration(for: bubble.message)
                    MessageBubbleActionMenuSupport.menu(
                        item: bubble,
                        reactionConfiguration: reactions,
                        canDeleteForMe: false,
                        deleteForMeTitle: "Delete for Me",
                        canDeleteForEveryone: viewModel.canDeleteMessage(bubble),
                        deleteForEveryoneTitle: "Delete Message",
                        onRetry: { Task { await viewModel.retry(bubble) } },
                        onDeleteForMe: nil,
                        onDeleteForEveryone: { viewModel.requestDeleteMessage(bubble) },
                        onManageUser: roomMessageManageAction(for: bubble),
                        onReport: incomingRoomMessageReportAction(for: bubble),
                        onReply: {
                            viewModel.beginReply(to: bubble)
                            actionMenuMessageID = nil
                        },
                        onSelectEmoji: { emoji in
                            Task { await viewModel.toggleReaction(messageID: messageID, emoji: emoji) }
                        },
                        onBrowseEmojis: {
                            emojiPickerMessageID = messageID
                            actionMenuMessageID = nil
                            DispatchQueue.main.async {
                                showsUnicodeEmojiPicker = true
                            }
                        },
                        onDismiss: { actionMenuMessageID = nil }
                    )
                }
            }
            .simultaneousGesture(initialScrollReleaseGesture)
            .onScrollGeometryChange(for: ConversationThreadScrollSupport.ScrollGeometrySignal.self) { geometry in
                ConversationThreadScrollSupport.ScrollGeometrySignal(
                    contentHeight: geometry.contentSize.height,
                    contentOffsetY: geometry.contentOffset.y,
                    containerHeight: geometry.containerSize.height
                )
            } action: { previous, signal in
                let sample = signal.sample
                if threadScrollViewportHeight <= 0, sample.containerHeight > 0 {
                    threadScrollViewportHeight = sample.containerHeight
                }
                if viewModel.isInitialScrollPinningBottom {
                    if lastScrollSample.map({ ConversationThreadScrollSupport.geometrySignalsMatch($0, sample) }) != true {
                        lastScrollSample = sample
                    }
                    handleInitialScrollGeometry(sample, proxy: proxy)
                } else if viewModel.isInitialScrollConfirmed,
                          previous.sample.isNearBottom != sample.isNearBottom {
                    viewModel.scrollCoordinator.reportNearBottom(
                        sample.isNearBottom,
                        conversationID: viewModel.scrollScopeConversationID
                    )
                }
            }
            .onChange(of: viewModel.scrollCoordinator.scrollCommandGeneration) { _, _ in
                applyCoordinatorScrollCommand(proxy: proxy)
            }
            .onChange(of: viewModel.phase) { _, phase in
                guard phase == .loaded else { return }
                if viewModel.showsEmpty {
                    viewModel.confirmInitialScrollPositionForEmptyThread()
                } else if !viewModel.messages.isEmpty {
                    startInitialScrollPositioning(proxy: proxy, reason: "phase-loaded")
                }
            }
            .onChange(of: viewModel.messages.count) { _, _ in
                guard viewModel.isInitialScrollPinningBottom else { return }
                guard !viewModel.messages.isEmpty else { return }
                startInitialScrollPositioning(proxy: proxy, reason: "messages-count")
            }
            .onChange(of: viewModel.sharedTrades.count) { _, _ in
                maintainInitialPinAfterRichContentHydration(proxy: proxy)
            }
            .onChange(of: viewModel.sharedPosts.count) { _, _ in
                maintainInitialPinAfterRichContentHydration(proxy: proxy)
            }
            .onChange(of: viewModel.sharedReels.count) { _, _ in
                maintainInitialPinAfterRichContentHydration(proxy: proxy)
            }
            .onChange(of: viewModel.sharedAchievements.count) { _, _ in
                maintainInitialPinAfterRichContentHydration(proxy: proxy)
            }
            .onChange(of: viewModel.selectedChannelID) { _, _ in
                resetInitialScrollSessionState()
                if viewModel.isInitialScrollConfirmed {
                    applyCoordinatorScrollCommand(proxy: proxy)
                }
            }
            .onChange(of: viewModel.pendingScrollMessageID) { _, messageID in
                guard viewModel.isInitialScrollConfirmed, let messageID else { return }
                DispatchQueue.main.async {
                    proxy.scrollTo(messageID.rawValue, anchor: .center)
                    viewModel.clearPendingScroll()
                }
            }
            .overlay(alignment: .bottom) {
                if viewModel.scrollCoordinator.showsNewMessagesIndicator {
                    newMessagesIndicator(proxy: proxy)
                }
            }
            .accessibilityIdentifier("tradeRooms.conversation.messageList")
            .onAppear {
                if viewModel.showsEmpty, viewModel.phase == .loaded {
                    viewModel.confirmInitialScrollPositionForEmptyThread()
                } else if !viewModel.messages.isEmpty, viewModel.phase == .loaded {
                    startInitialScrollPositioning(proxy: proxy, reason: "messageList-onAppear")
                }
            }
            .onDisappear {
                resetInitialScrollSessionState()
            }
        }
    }

    private var initialScrollReleaseGesture: some Gesture {
        DragGesture(minimumDistance: 8)
            .onChanged { value in
                guard viewModel.isInitialScrollPinningBottom else { return }
                guard value.translation.height > 0 else { return }
                releaseInitialBottomPinToUser(reason: "user-drag-up")
            }
    }

    private func resetInitialScrollSessionState() {
        initialScrollRetryTask?.cancel()
        settlingStabilityTask?.cancel()
        lastScrollContentHeight = 0
        lastScrollSample = nil
        userReleasedInitialPin = false
    }

    private func tryStartInitialScrollWhenViewportReady(proxy: ScrollViewProxy) {
        guard threadScrollViewportHeight > 0 else { return }
        guard viewModel.phase == .loaded, !viewModel.messages.isEmpty else { return }
        startInitialScrollPositioning(proxy: proxy, reason: "viewport-ready")
    }

    private func releaseInitialBottomPinToUser(reason: String) {
        guard !userReleasedInitialPin else { return }
        guard viewModel.isInitialScrollPinningBottom else { return }
        userReleasedInitialPin = true
        settlingStabilityTask?.cancel()
        initialScrollRetryTask?.cancel()
        viewModel.confirmInitialScrollPosition(userInitiatedRelease: true)
    }

    private func newMessagesIndicator(proxy: ScrollViewProxy) -> some View {
        Button {
            viewModel.scrollCoordinator.jumpToLatest(conversationID: viewModel.scrollScopeConversationID)
            applyCoordinatorScrollCommand(proxy: proxy)
        } label: {
            HStack(spacing: ExperienceSpacing.xs) {
                Image(systemName: "chevron.down")
                Text("New messages")
            }
            .font(.caption.weight(.semibold))
            .foregroundStyle(colors.primaryText)
            .padding(.horizontal, ExperienceSpacing.md)
            .padding(.vertical, ExperienceSpacing.xs)
            .background(
                colors.navigationBackground.opacity(0.96),
                in: Capsule(style: .continuous)
            )
            .overlay(
                Capsule(style: .continuous)
                    .stroke(colors.border, lineWidth: 1)
            )
        }
        .buttonStyle(.experiencePlain)
        .padding(.bottom, ExperienceSpacing.sm)
    }

    private func maintainInitialPinAfterRichContentHydration(proxy: ScrollViewProxy) {
        guard viewModel.initialScrollPhase == .settling else { return }
        guard !userReleasedInitialPin else { return }
        guard let sample = lastScrollSample, sample.isNearBottom else { return }
        maintainInitialBottomPin(sample: sample, proxy: proxy, reason: "shared-content-hydrated")
        scheduleSettlingStabilityCheck(proxy: proxy)
    }

    private func startInitialScrollPositioning(proxy: ScrollViewProxy, reason: String) {
        guard !viewModel.isInitialScrollConfirmed else { return }
        guard !viewModel.shouldDeferInitialBottomPin else { return }
        guard !viewModel.messages.isEmpty else { return }
        guard threadScrollViewportHeight > 0 else { return }

        if viewModel.initialScrollPhase == .pending {
            viewModel.beginInitialScrollPositioning()
            scheduleInitialScrollRetries(proxy: proxy)
        }

        scrollToLatest(proxy: proxy, animated: false, reason: reason)
    }

    private func handleInitialScrollGeometry(
        _ sample: ConversationThreadScrollSupport.LayoutSample,
        proxy: ScrollViewProxy
    ) {
        let contentSizeDelta = sample.contentHeight - lastScrollContentHeight
        if abs(contentSizeDelta) >= 1 {
            lastScrollContentHeight = sample.contentHeight
        }

        switch viewModel.initialScrollPhase {
        case .pending:
            tryStartInitialScrollWhenViewportReady(proxy: proxy)
        case .positioning:
            guard threadScrollViewportHeight > 0 else { return }
            guard sample.containerHeight > 0 else { return }
            guard sample.isNearBottom else { return }
            viewModel.beginInitialScrollSettling()
            scrollToLatest(proxy: proxy, animated: false, reason: "enter-settling")
            scheduleSettlingStabilityCheck(proxy: proxy)
        case .settling:
            if userReleasedInitialPin { return }
            if contentSizeDelta <= 1,
               sample.distanceFromBottom > ConversationThreadScrollSupport.userScrollReleaseThreshold
            {
                releaseInitialBottomPinToUser(reason: "scroll-offset-away-from-bottom")
                return
            }
            maintainInitialBottomPin(sample: sample, proxy: proxy, reason: "layout-geometry-change")
            scheduleSettlingStabilityCheck(proxy: proxy)
        case .confirmed:
            break
        }
    }

    private func maintainInitialBottomPin(
        sample: ConversationThreadScrollSupport.LayoutSample,
        proxy: ScrollViewProxy,
        reason: String
    ) {
        guard viewModel.initialScrollPhase == .settling else { return }
        guard !userReleasedInitialPin else { return }
        guard ConversationThreadScrollSupport.shouldMaintainInitialBottomPin(sample: sample) else { return }
        scrollToLatest(proxy: proxy, animated: false, reason: reason)
    }

    private func scheduleSettlingStabilityCheck(proxy: ScrollViewProxy) {
        guard viewModel.initialScrollPhase == .settling else { return }
        guard !userReleasedInitialPin else { return }

        settlingStabilityTask?.cancel()
        let baselineHeight = lastScrollContentHeight
        settlingStabilityTask = Task { @MainActor in
            try? await Task.sleep(nanoseconds: ConversationThreadScrollSupport.settlingStabilityDelayNs)
            guard !Task.isCancelled else { return }
            guard viewModel.initialScrollPhase == .settling else { return }
            guard !userReleasedInitialPin else { return }
            guard lastScrollContentHeight == baselineHeight else { return }
            guard lastScrollSample?.isNearBottom == true else { return }

            scrollToLatest(proxy: proxy, animated: false, reason: "settling-stable")
            viewModel.confirmInitialScrollPosition()
        }
    }

    private func scheduleInitialScrollRetries(proxy: ScrollViewProxy) {
        initialScrollRetryTask?.cancel()
        initialScrollRetryTask = Task { @MainActor in
            for attempt in 1...ConversationThreadScrollSupport.initialScrollRetryCount {
                guard !Task.isCancelled else { return }
                guard viewModel.isInitialScrollPinningBottom else { return }
                scrollToLatest(proxy: proxy, animated: false, reason: "retry-\(attempt)")
                try? await Task.sleep(nanoseconds: ConversationThreadScrollSupport.initialScrollRetryIntervalNs)
            }
            guard !Task.isCancelled else { return }
            guard viewModel.isInitialScrollPinningBottom else { return }
            viewModel.confirmInitialScrollPosition()
        }
    }

    private func scrollToLatest(proxy: ScrollViewProxy, animated: Bool, reason: String) {
        #if DEBUG
        ConversationThreadScrollActions.scrollToLatest(
            proxy: proxy,
            newestMessageID: viewModel.newestMessageID,
            timelineContainsTarget: threadTimelineContainsScrollTarget,
            animated: animated,
            reduceMotion: reduceMotion,
            reason: reason,
            conversationID: viewModel.scrollScopeConversationID,
            debugContext: ConversationScrollDiagnostics.ScrollAttemptContext(
                firstMessageID: viewModel.messages.first?.id,
                lastMessageID: viewModel.messages.last?.id,
                initialScrollPhase: String(describing: viewModel.initialScrollPhase),
                phase: String(describing: viewModel.phase),
                messageCount: viewModel.messages.count,
                hasMoreOlder: viewModel.hasMoreOlder
            )
        )
        #else
        ConversationThreadScrollActions.scrollToLatest(
            proxy: proxy,
            newestMessageID: viewModel.newestMessageID,
            timelineContainsTarget: threadTimelineContainsScrollTarget,
            animated: animated,
            reduceMotion: reduceMotion,
            reason: reason,
            conversationID: viewModel.scrollScopeConversationID
        )
        #endif
    }

    private func threadTimelineContainsScrollTarget(_ target: String) -> Bool {
        viewModel.timeline.contains { item in
            if case .message(let bubble) = item {
                return bubble.id.rawValue == target
            }
            return target == ConversationScrollAnchorID.bottom
        }
    }

    private func applyCoordinatorScrollCommand(proxy: ScrollViewProxy) {
        ConversationThreadScrollActions.applyCoordinatorScrollCommand(
            proxy: proxy,
            coordinator: viewModel.scrollCoordinator,
            appliedGeneration: &appliedScrollCommandGeneration,
            reduceMotion: reduceMotion,
            isInitialScrollConfirmed: viewModel.isInitialScrollConfirmed
        )
    }

    private func incomingRoomMessageReportAction(for bubble: ConversationBubbleItem) -> (() -> Void)? {
        guard !bubble.isOutgoing,
              bubble.message.senderProfileID != viewModel.viewerID
        else { return nil }
        return {
            ExperienceHaptics.play(.selection)
            ContentReportSupport.presentTradeRoomMessage(
                message: bubble.message,
                presenter: appEnvironment.contentReportPresenter
            )
        }
    }

    private var conversationMemberActionDialogTitle: String {
        guard let action = viewModel.pendingMemberAction else { return "" }
        return viewModel.memberActionTitle(for: action)
    }

    private func roomMessageManageAction(for bubble: ConversationBubbleItem) -> (() -> Void)? {
        guard viewModel.canManageMessageMember(bubble) else { return nil }
        return {
            actionMenuMessageID = nil
            viewModel.requestManageMember(bubble)
        }
    }

    private var navigationPipelineID: String {
        let base = externalPresentationIdentity.isEmpty ? "room-static" : externalPresentationIdentity
        return "\(base)#i\(navigationIntentEpoch)"
    }

    private func handleWillEnterForeground() {
        let hasStoreFocus = RoomNavigationFocusStore.shared.pendingFocus(for: viewModel.roomID) != nil
        let presentation = externalPresentationIdentity.isEmpty ? nil : externalPresentationIdentity
        RoomNotificationNavigationTrace.event(
            .init(
                stage: "view.willEnterForeground",
                roomID: viewModel.roomID.rawValue,
                presentationID: presentation,
                selectedChannelID: viewModel.selectedChannelID?.rawValue,
                vmIdentity: ObjectIdentifier(viewModel),
                detail: hasStoreFocus ? "storeFocus=present" : "storeFocus=absent"
            )
        )
        viewModel.resumeRealtimeIfNeeded()
        navigationIntentEpoch = RoomNavigationFocusStore.shared.intentRevision(
            for: viewModel.roomID,
            resolvedRoomID: viewModel.room?.id
        )
        viewModel.applyNavigationIntentIfNeeded()
        Task {
            await broadcastCoordinator.refreshStatus(roomID: viewModel.activeRoomID)
            await tryOpenLiveBroadcastFromNavigationIfReady()
            await liveVoiceCoordinator.refreshGeneralVoicePresenceIfStale(for: viewModel.roomID)
            if broadcastCoordinator.isCurrentUserObsBroadcaster(
                for: viewModel.roomID,
                userId: obsBroadcastController.viewerUserId
            ) {
                await obsBroadcastController.refreshFromServer(roomID: viewModel.roomID)
            }
        }
    }

    private func tryOpenLiveBroadcastFromNavigationIfReady() async {
        guard viewModel.pendingOpenLiveBroadcast else { return }
        guard viewModel.phase == .loaded, viewModel.room != nil else { return }
        guard let revision = viewModel.pendingLiveWatchIntentRevision else { return }
        guard revision > fulfilledLiveWatchIntentRevision else { return }

        let roomID = viewModel.activeRoomID
        let roomTitle = viewModel.room?.name ?? "Trade Room"
        switch await broadcastCoordinator.openLiveWatchFromNavigation(roomID: roomID, roomTitle: roomTitle) {
        case .presented:
            liveDeepLinkEndedNotice = nil
            fulfilledLiveWatchIntentRevision = revision
            viewModel.completeLiveWatchNavigationIntent(revision: revision)
        case .streamEnded:
            liveDeepLinkEndedNotice = "This live stream has ended."
            fulfilledLiveWatchIntentRevision = revision
            viewModel.completeLiveWatchNavigationIntent(revision: revision)
        case .pending:
            break
        }
    }

    @ToolbarContentBuilder
    private var conversationNavigationToolbarContent: some ToolbarContent {
        ToolbarItem(placement: .principal) {
            conversationTitleSwitcher
        }
        ToolbarItem(placement: .topBarTrailing) {
            conversationTrailingToolbar
        }
    }

    private var conversationTitleSwitcher: some View {
        Button {
            showsRoomSwitcher = true
        } label: {
            HStack(spacing: 4) {
                VStack(spacing: 0) {
                    Text(viewModel.title)
                        .experienceStyle(.headline, color: colors.primaryText)
                        .lineLimit(1)
                    if let channel = viewModel.selectedChannel {
                        Text(channel.displayTitle)
                            .experienceStyle(.caption2, color: colors.tertiaryText)
                            .lineLimit(1)
                    }
                }
                Image(systemName: "chevron.down")
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(colors.tertiaryText)
            }
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("tradeRooms.conversation.title")
        .accessibilityLabel("\(viewModel.title), switch trade room")
        .popover(isPresented: $showsRoomSwitcher, arrowEdge: .top) {
            let _ = favoritesStore.revision
            TradeRoomMembershipPickerPopover(
                rooms: viewModel.yourRoomsForSwitcher,
                currentRoomID: viewModel.activeRoomID
            ) { roomID in
                showsRoomSwitcher = false
                viewModel.switchToRoom(roomID)
            }
            .presentationCompactAdaptation(.popover)
        }
    }

    @ViewBuilder
    private var conversationTrailingToolbar: some View {
        if viewModel.canManageRoom {
            Button {
                viewModel.openManageRoom()
            } label: {
                Image(systemName: "gearshape")
                    .font(.system(size: 17, weight: .medium))
                    .foregroundStyle(colors.primaryText)
                    .experienceTouchTarget()
            }
            .accessibilityLabel("Manage Room")
            .accessibilityIdentifier("tradeRooms.conversation.manage")
        } else if viewModel.canModerateRoom {
            Button {
                viewModel.openMembers()
            } label: {
                Image(systemName: "person.2.badge.gearshape")
                    .font(.system(size: 17, weight: .medium))
                    .foregroundStyle(colors.primaryText)
                    .experienceTouchTarget()
            }
            .accessibilityLabel("Moderate members")
            .accessibilityIdentifier("tradeRooms.conversation.moderate")
        } else if viewModel.isMember || viewModel.isOwner {
            conversationMemberMenu
        }
    }

    private var conversationMemberMenu: some View {
        Menu {
            if let room = viewModel.room,
               RoomInfoViewModel.inviteURL(slug: room.slug, roomID: room.id) != nil {
                Button("Share Link", systemImage: "square.and.arrow.up") {
                    showsInviteShareSheet = true
                }
                Button("Copy Link", systemImage: "link") {
                    copyInviteLink(for: room)
                }
            }
            if viewModel.viewerID != nil, let room = viewModel.room {
                Button("Create Feed Post", systemImage: "text.badge.plus") {
                    createFeedPost(for: room)
                }
            }
            if viewModel.isMember || viewModel.isOwner {
                Divider()
                Button {
                    Task { await viewModel.toggleFavoriteRoom() }
                } label: {
                    Label(
                        viewModel.isRoomFavorited ? "Unfavorite Room" : "Favorite Room",
                        systemImage: viewModel.isRoomFavorited ? "star.fill" : "star"
                    )
                }
                Button {
                    showsRoomNotificationSettings = true
                } label: {
                    Label("Notifications", systemImage: "bell.badge")
                }
                if !viewModel.isOwner {
                    Button(role: .destructive) {
                        viewModel.requestLeaveRoom()
                    } label: {
                        Label("Leave Room", systemImage: "rectangle.portrait.and.arrow.right")
                    }
                }
            }
        } label: {
            ExperienceIcon(icon: .more, size: .md, color: colors.primaryText)
                .experienceControlHitTarget()
        }
        .accessibilityIdentifier("tradeRooms.conversation.menu")
    }
}
