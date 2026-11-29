import SwiftUI
import UIKit

/// Production conversation thread, replaces the Messages `thread` placeholder.
struct ConversationView: View {
    @State private var viewModel: ConversationViewModel
    @State private var contentRevealed = false
    @State private var appliedScrollCommandGeneration: UInt64 = 0
    @State private var initialScrollRetryTask: Task<Void, Never>?
    @State private var settlingStabilityTask: Task<Void, Never>?
    @State private var lastScrollContentHeight: CGFloat = 0
    @State private var lastScrollSample: ScrollLayoutSample?
    @State private var userReleasedInitialPin = false
    @State private var threadScrollViewportHeight: CGFloat = 0
    @State private var sharedMediaSheetPresentation: ConversationSharedMediaSheetPresentation?
    @State private var actionMenuMessageID: MessageID?
    @State private var showsUnicodeEmojiPicker = false
    @State private var emojiPickerMessageID: MessageID?
    @State private var showsGroupSettings = false
    @State private var showsGroupMembers = false
    @Bindable private var inboxStore = MessagesInboxStore.shared
    private let imagePipeline: any ImagePipeline
    private let dataEnvironment: DataEnvironment?
    private let detailCache: DetailPresentationCache
    private let navigationCoordinator: NavigationCoordinator?

    @Environment(\.themeColors) private var colors
    @Environment(\.appEnvironment) private var appEnvironment
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private typealias ScrollLayoutSample = ConversationThreadScrollSupport.LayoutSample

    init(
        conversationID: ConversationID,
        data: DataEnvironment,
        navigationCoordinator: NavigationCoordinator? = nil
    ) {
        _viewModel = State(
            initialValue: ConversationViewModel(
                conversationID: conversationID,
                messages: data.messages,
                profiles: data.profiles,
                session: data.session,
                uploadService: data.uploadService,
                objectStorage: data.objectStorage,
                detailCache: data.detailCache,
                trades: data.trades,
                feed: data.feed,
                achievements: data.achievements,
                notifications: data.notifications,
                realtimeHub: data.realtimeHub,
                rpc: data.rpc
            )
        )
        self.imagePipeline = data.imagePipeline
        self.dataEnvironment = data
        self.detailCache = data.detailCache
        self.navigationCoordinator = navigationCoordinator
    }

    /// Test / previews.
    init(viewModel: ConversationViewModel, imagePipeline: any ImagePipeline) {
        _viewModel = State(initialValue: viewModel)
        self.imagePipeline = imagePipeline
        self.detailCache = DetailPresentationCache()
        self.dataEnvironment = nil
        self.navigationCoordinator = nil
    }

    var body: some View {
        VStack(spacing: 0) {
            if let roomID = linkedDemoTradeRoomID {
                demoTradeRoomBanner(roomID: roomID)
            }
            content
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            if let deleteErrorMessage = viewModel.deleteErrorMessage {
                Text(deleteErrorMessage)
                    .experienceStyle(.caption, color: colors.error)
                    .padding(.horizontal, ExperienceSpacing.md)
                    .padding(.vertical, ExperienceSpacing.xs)
            }
            if !viewModel.isSelectionMode,
               !viewModel.isMessagingBlocked,
               viewModel.phase == .loaded || viewModel.showsEmpty || !viewModel.messages.isEmpty
            {
                ConversationComposerView(viewModel: viewModel, imagePipeline: imagePipeline)
            } else if viewModel.isMessagingBlocked {
                blockedComposerBanner
            }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if viewModel.isSelectionMode {
                selectionActionBar
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .experienceScreenBackground(fillsContentArea: false)
        .experienceNavigationTitle(viewModel.isSelectionMode ? viewModel.selectionToolbarTitle : viewModel.title)
        .experienceChevronOnlyBackNavigationChrome(when: !viewModel.isSelectionMode)
        .conversationThreadInteractiveContentPopIfAvailable()
        .liveVoiceTopSessionChrome()
        .toolbar(.hidden, for: .tabBar)
        .toolbar {
            ToolbarItem(placement: .topBarLeading) {
                if viewModel.isSelectionMode {
                    Button("Cancel") {
                        viewModel.cancelSelectionMode()
                    }
                    .accessibilityIdentifier("conversation.selection.cancel")
                }
            }
            ToolbarItem(placement: .principal) {
                if viewModel.isSelectionMode {
                    Text(viewModel.selectionToolbarTitle)
                        .experienceStyle(.headline, color: colors.primaryText)
                        .lineLimit(1)
                        .accessibilityIdentifier("conversation.selection.title")
                } else {
                    conversationHeaderTitle
                }
            }
            ToolbarItem(placement: .topBarTrailing) {
                if viewModel.showsConversationActionsMenu {
                    conversationActionsMenu
                }
            }
        }
        .sheet(isPresented: $showsGroupSettings) {
            if let conversation = viewModel.conversation, conversation.isGroup {
                GroupConversationSettingsView(
                    conversation: conversation,
                    imagePipeline: imagePipeline,
                    onSave: { name, jpeg in
                        try await viewModel.updateGroupConversationMetadata(name: name, avatarJPEG: jpeg)
                    }
                )
            }
        }
        .sheet(isPresented: $showsGroupMembers) {
            if let dataEnvironment,
               let conversation = viewModel.conversation, conversation.isGroup {
                NavigationStack {
                    GroupConversationMembersView(
                        conversation: conversation,
                        data: dataEnvironment,
                        navigationCoordinator: navigationCoordinator,
                        onOpenProfile: { profileID in
                            showsGroupMembers = false
                            openPeerProfile(profileID)
                        }
                    )
                }
            }
        }
        .fullScreenCover(isPresented: $showsUnicodeEmojiPicker) {
            UnicodeEmojiPickerSheet { emoji in
                if let messageID = emojiPickerMessageID {
                    Task { await viewModel.toggleReaction(messageID: messageID, emoji: emoji) }
                }
                showsUnicodeEmojiPicker = false
                emojiPickerMessageID = nil
            }
        }
        .sheet(item: $sharedMediaSheetPresentation) { presentation in
            ConversationSharedMediaView(
                viewModel: presentation.viewModel,
                imagePipeline: imagePipeline,
                onViewInChat: { messageID in
                    sharedMediaSheetPresentation = nil
                    viewModel.navigateToMessageFromSharedMedia(messageID)
                },
                onOpenSharedTrade: { tradeID, preview in
                    sharedMediaSheetPresentation = nil
                    navigationCoordinator?.pushSocialTrade(
                        tradeID,
                        cache: detailCache,
                        preview: preview
                    )
                }
            )
            .accessibilityIdentifier("conversation.sharedMedia.sheet")
        }
        .alert(viewModel.blockConfirmationTitle, isPresented: $viewModel.showsBlockConfirmation) {
            Button(viewModel.blockedByMe ? "Unblock" : "Block", role: viewModel.blockedByMe ? nil : .destructive) {
                Task { await viewModel.confirmBlockToggle() }
            }
            Button("Cancel", role: .cancel) {
                viewModel.pendingBlockAction = nil
            }
        } message: {
            Text(viewModel.blockConfirmationMessage)
        }
        .alert("Leave Group?", isPresented: $viewModel.showsLeaveGroupConfirmation) {
            Button("Leave Group", role: .destructive) {
                Task { await viewModel.confirmLeaveGroup() }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("You will stop receiving messages from this group.")
        }
        .alert(
            "Couldn't leave group",
            isPresented: Binding(
                get: { viewModel.leaveGroupErrorMessage != nil },
                set: { presented in
                    if !presented { viewModel.leaveGroupErrorMessage = nil }
                }
            )
        ) {
            Button("OK", role: .cancel) {
                viewModel.leaveGroupErrorMessage = nil
            }
        } message: {
            Text(viewModel.leaveGroupErrorMessage ?? "")
        }
        .alert("Delete Conversation?", isPresented: $viewModel.showsDeleteConversationConfirmation) {
            Button("Delete", role: .destructive) {
                Task { await viewModel.confirmDeleteConversation() }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("This will remove this conversation from your messages.")
        }
        .confirmationDialog(
            viewModel.batchDeleteConfirmationTitle,
            isPresented: $viewModel.showsBatchDeleteConfirmation,
            titleVisibility: .visible
        ) {
            if viewModel.offersDeleteForEveryoneInBatch {
                Button("Delete for Everyone", role: .destructive) {
                    Task { await viewModel.confirmDeleteSelectedForEveryone() }
                }
            }
            Button("Delete for Me", role: .destructive) {
                Task { await viewModel.confirmDeleteSelectedForMe() }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text(viewModel.batchDeleteConfirmationMessage)
        }
        .alert(
            "Couldn't delete conversation",
            isPresented: Binding(
                get: { viewModel.deleteConversationErrorMessage != nil },
                set: { presented in
                    if !presented { viewModel.deleteConversationErrorMessage = nil }
                }
            )
        ) {
            Button("OK", role: .cancel) {
                viewModel.deleteConversationErrorMessage = nil
            }
        } message: {
            Text(viewModel.deleteConversationErrorMessage ?? "")
        }
        .onChange(of: viewModel.shouldDismissAfterConversationDelete) { _, shouldDismiss in
            guard shouldDismiss else { return }
            navigationCoordinator?.pop()
        }
        .onChange(of: inboxStore.activityRevision) { _, _ in
            viewModel.mergeConversationMetadataFromInbox()
        }
        .experienceDetailEntry(revealed: contentRevealed, reduceMotion: reduceMotion)
        .onAppear {
#if DEBUG
            ConversationOpenTrace.viewAppeared(conversationID: viewModel.conversationID.rawValue)
#endif
            guard !contentRevealed else { return }
            ExperienceMotion.withAnimation(
                ExperienceMotion.navigation,
                reduceMotion: reduceMotion
            ) {
                contentRevealed = true
            }
        }
        .task {
            resetInitialScrollSessionState()
            viewModel.loadIfNeeded()
            #if DEBUG
            await applyConversationScreenshotHooksIfNeeded()
            #endif
        }
        .onDisappear {
            resetInitialScrollSessionState()
            viewModel.stopRealtime()
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillChangeFrameNotification)) { notification in
            guard viewModel.isInitialScrollConfirmed else { return }
            guard let frame = notification.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else {
                return
            }
            let screenHeight = UIScreen.main.bounds.height
            let isVisible = frame.minY < screenHeight
            viewModel.scrollCoordinator.reportKeyboardVisible(
                isVisible,
                conversationID: viewModel.conversationID
            )
        }
    }

    #if DEBUG
    private func applyConversationScreenshotHooksIfNeeded() async {
        let args = ProcessInfo.processInfo.arguments
        guard args.contains("-uitesting-messages-thread-send") else { return }
        // Wait for fixture timeline to settle, then send one optimistic message.
        for _ in 0..<20 {
            if viewModel.phase == .loaded { break }
            try? await Task.sleep(nanoseconds: 100_000_000)
        }
        guard viewModel.phase == .loaded else { return }
        viewModel.draft = "Locked in, R:R looks clean."
        await viewModel.sendText()
    }
    #endif

    @ViewBuilder
    private var content: some View {
        switch viewModel.phase {
        case .idle, .loading:
            if viewModel.messages.isEmpty {
                ExperienceLoadingOverlay(label: "Loading conversation")
            } else {
                messageList
            }
        case .failed(let message):
            if viewModel.messages.isEmpty {
                ExperienceErrorState(
                    title: "Couldn't load conversation",
                    message: message,
                    onRetry: { viewModel.retryLoad() }
                )
            } else {
                // Keep cached thread visible while offline / after a soft refresh failure.
                messageList
            }
        case .loaded where viewModel.showsEmpty:
            ExperienceEmptyState(
                icon: .messages,
                title: "No messages yet",
                message: "Say hello to start the conversation."
            )
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        case .loaded:
            messageList
        }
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

                    ForEach(viewModel.timeline) { item in
                        switch item {
                        case .daySeparator(_, let title):
                            ConversationDaySeparatorView(title: title)
                        case .message(let bubble):
                            ConversationBubbleView(
                                item: bubble,
                                peerProfile: viewModel.peerProfile,
                                imagePipeline: imagePipeline,
                                feed: dataEnvironment?.feed,
                                objectStorage: dataEnvironment?.objectStorage,
                                viewerProfileID: viewModel.viewerID,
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
                                onRetry: {
                                    Task { await viewModel.retry(bubble) }
                                },
                                onDelete: {
                                    Task { await viewModel.deleteMessageForMe(bubble) }
                                },
                                onSharedTradeTap: { tradeID in
                                    #if DEBUG
                                    SharedTradeOpenDiagnostics.tapped(tradeID: tradeID)
                                    #endif
                                    let preview =
                                        viewModel.sharedTrade(for: bubble.message)
                                        ?? viewModel.sharedTrades[tradeID]
                                    navigationCoordinator?.pushSocialTrade(
                                        tradeID,
                                        cache: detailCache,
                                        preview: preview
                                    )
                                },
                                onSharedContentTap: { reference in
                                    guard let navigationCoordinator else { return }
                                    let data = appEnvironment.data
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
                                            cache: detailCache,
                                            coordinator: navigationCoordinator,
                                            hydrationContext: context,
                                            hydrationSurface: .dm
                                        )
                                    }
                                },
                                onSharedStoryTap: { payload in
                                    guard let feed = dataEnvironment?.feed else { return }
                                    StoryShareNavigation.open(
                                        payload: payload,
                                        feed: feed,
                                        cache: detailCache,
                                        coordinator: navigationCoordinator
                                    )
                                },
                                onStoryReplyTap: { payload in
                                    guard let feed = dataEnvironment?.feed else { return }
                                    StoryReplyNavigation.open(
                                        payload: payload,
                                        feed: feed,
                                        cache: detailCache,
                                        coordinator: navigationCoordinator
                                    )
                                },
                                onSharedProfileTap: { payload in
                                    ProfileShareNavigation.open(
                                        payload: payload,
                                        cache: detailCache,
                                        coordinator: navigationCoordinator
                                    )
                                },
                                isSelectionMode: viewModel.isSelectionMode,
                                isSelected: viewModel.isMessageSelected(bubble.id),
                                onToggleSelection: {
                                    viewModel.toggleMessageSelection(bubble.id)
                                },
                                onReport: incomingMessageReportAction(for: bubble),
                                replyParentPresentation: viewModel.replyParentPresentation(for: bubble.message),
                                onReplyParentTap: {
                                    if let parentID = bubble.message.replyToMessageID {
                                        viewModel.jumpToReplyParent(parentID)
                                    }
                                }
                            )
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
                                scrollToLatest(
                                    proxy: proxy,
                                    animated: false,
                                    reason: "newest-bubble-onAppear"
                                )
                            }
                        }
                    }

                    Color.clear
                        .frame(height: 1)
                        .id(ConversationScrollAnchorID.bottom)
                        .onAppear {
                            guard viewModel.isInitialScrollPinningBottom else { return }
                            scrollToLatest(
                                proxy: proxy,
                                animated: false,
                                reason: "bottom-anchor-onAppear"
                            )
                        }
                }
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
                            canDeleteForMe: viewModel.canDeleteForMe(bubble),
                            canDeleteForEveryone: viewModel.canDeleteForEveryone(bubble),
                            onRetry: { Task { await viewModel.retry(bubble) } },
                            onReport: incomingMessageReportAction(for: bubble),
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
                        canDeleteForMe: viewModel.canDeleteForMe(bubble),
                        deleteForMeTitle: "Delete for Me",
                        canDeleteForEveryone: viewModel.canDeleteForEveryone(bubble),
                        deleteForEveryoneTitle: "Delete for Everyone",
                        onRetry: { Task { await viewModel.retry(bubble) } },
                        onDeleteForMe: {
                            Task { await viewModel.deleteMessageForMe(bubble) }
                        },
                        onDeleteForEveryone: {
                            Task { await viewModel.deleteMessageForEveryone(bubble) }
                        },
                        onReport: incomingMessageReportAction(for: bubble),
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
                        conversationID: viewModel.conversationID
                    )
                }
            }
            .onChange(of: viewModel.scrollCoordinator.scrollCommandGeneration) { _, _ in
                applyCoordinatorScrollCommand(proxy: proxy)
            }
            .onChange(of: viewModel.phase) { _, phase in
                guard phase == .loaded else { return }
                viewModel.applyNavigationIntentIfNeeded()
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
            .onChange(of: viewModel.pendingScrollMessageID) { _, messageID in
                guard viewModel.isInitialScrollConfirmed, let messageID else { return }
                DispatchQueue.main.async {
                    if reduceMotion {
                        proxy.scrollTo(messageID.rawValue, anchor: .center)
                    } else {
                        withAnimation(ExperienceMotion.preferred(ExperienceMotion.navigation, reduceMotion: false)) {
                            proxy.scrollTo(messageID.rawValue, anchor: .center)
                        }
                    }
                    viewModel.clearPendingScroll()
                }
            }
            .overlay(alignment: .bottom) {
                if viewModel.scrollCoordinator.showsNewMessagesIndicator {
                    newMessagesIndicator(proxy: proxy)
                }
            }
            .accessibilityIdentifier("conversation.messageList")
            .onAppear {
                if viewModel.showsEmpty, viewModel.phase == .loaded {
                    viewModel.confirmInitialScrollPositionForEmptyThread()
                } else if !viewModel.messages.isEmpty, viewModel.phase == .loaded {
                    if viewModel.isInitialScrollConfirmed {
                        applyCoordinatorScrollCommand(proxy: proxy)
                    } else {
                        startInitialScrollPositioning(proxy: proxy, reason: "messageList-onAppear")
                    }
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

    private func tryStartInitialScrollWhenViewportReady(proxy: ScrollViewProxy) {
        guard threadScrollViewportHeight > 0 else { return }
        guard viewModel.phase == .loaded, !viewModel.messages.isEmpty else { return }
        startInitialScrollPositioning(proxy: proxy, reason: "viewport-ready")
    }

    private func maintainInitialPinAfterRichContentHydration(proxy: ScrollViewProxy) {
        guard viewModel.initialScrollPhase == .settling else { return }
        guard !userReleasedInitialPin else { return }
        guard let sample = lastScrollSample, sample.isNearBottom else { return }
        maintainInitialBottomPin(sample: sample, proxy: proxy, reason: "shared-content-hydrated")
        scheduleSettlingStabilityCheck(proxy: proxy)
    }

    private func resetInitialScrollSessionState() {
        initialScrollRetryTask?.cancel()
        settlingStabilityTask?.cancel()
        lastScrollContentHeight = 0
        lastScrollSample = nil
        userReleasedInitialPin = false
    }

    private func releaseInitialBottomPinToUser(reason: String) {
        guard !userReleasedInitialPin else { return }
        guard viewModel.isInitialScrollPinningBottom else { return }
        userReleasedInitialPin = true
        settlingStabilityTask?.cancel()
        initialScrollRetryTask?.cancel()
#if DEBUG
        ConversationScrollDiagnostics.logInitialScrollPhase(
            "release-\(reason)",
            conversationID: viewModel.conversationID,
            messageCount: viewModel.messages.count,
            newestMessageID: viewModel.newestMessageID,
            pendingRichLayout: viewModel.hasPendingRichContentLayout
        )
#endif
        viewModel.confirmInitialScrollPosition(userInitiatedRelease: true)
    }

    private func newMessagesIndicator(proxy: ScrollViewProxy) -> some View {
        Button {
            viewModel.scrollCoordinator.jumpToLatest(conversationID: viewModel.conversationID)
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
        .accessibilityIdentifier("conversation.newMessagesIndicator")
    }

    private var linkedDemoTradeRoomID: RoomID? {
        guard ExploreModeSupport.isActive else { return nil }
        return DemoExploreInboxFixtures.linkedTradeRoomID(for: viewModel.conversationID)
    }

    private func demoTradeRoomBanner(roomID: RoomID) -> some View {
        ProfileTradeRoomDestinationRow {
            openDemoTradeRoom(roomID)
        }
        .padding(.horizontal, ExperienceSpacing.md)
        .padding(.vertical, ExperienceSpacing.sm)
        .background(colors.navigationBackground.opacity(0.98))
    }

    private func openDemoTradeRoom(_ roomID: RoomID) {
        guard DemoExploreTradeRoom.isLocalRoom(roomID) else { return }
        ExperienceHaptics.play(.selection)
        navigationCoordinator?.pushRoom(roomID)
    }

    @ViewBuilder
    private var conversationActionsMenu: some View {
        Menu {
            if viewModel.showsGroupConversationActions {
                groupConversationActionsMenu
            } else if viewModel.showsDirectMessageActions {
                directConversationActionsMenu
            }
        } label: {
            Image(systemName: "ellipsis")
                .font(.body.weight(.semibold))
                .foregroundStyle(colors.primaryText)
        }
        .accessibilityLabel("Conversation actions")
        .accessibilityIdentifier("conversation.actions.menu")
    }

    @ViewBuilder
    private var groupConversationActionsMenu: some View {
        Button("Group Settings") {
            showsGroupSettings = true
        }
        Button("Members") {
            openGroupMembers()
        }
        sharedMediaMenuButton
        muteMenuButton
        Button("Select Messages") {
            viewModel.enterSelectionMode()
        }
        Divider()
        Button("Leave Group", role: .destructive) {
            viewModel.requestLeaveGroup()
        }
    }

    @ViewBuilder
    private var directConversationActionsMenu: some View {
        if let profileID = viewModel.peerProfileID {
            Button("View Profile") {
                openPeerProfile(profileID)
            }
        }
        sharedMediaMenuButton
        muteMenuButton
        Button("Select Messages") {
            viewModel.enterSelectionMode()
        }
        Divider()
        if let peerProfileID = viewModel.peerProfileID {
            Button("Report User", role: .destructive) {
                ExperienceHaptics.play(.selection)
                ContentReportSupport.presentUser(
                    profileID: peerProfileID,
                    displayName: viewModel.peerProfile?.displayName,
                    presenter: appEnvironment.contentReportPresenter
                )
            }
        }
        if viewModel.blockedByMe {
            Button("Unblock User") {
                viewModel.requestBlockToggle()
            }
        } else {
            Button("Block User", role: .destructive) {
                viewModel.requestBlockToggle()
            }
        }
        Divider()
        Button("Delete Conversation", role: .destructive) {
            viewModel.requestDeleteConversation()
        }
    }

    private var sharedMediaMenuButton: some View {
        Button("Shared Media") {
            sharedMediaSheetPresentation = ConversationSharedMediaSheetPresentation(
                viewModel: viewModel.makeSharedMediaViewModel()
            )
        }
    }

    private var muteMenuButton: some View {
        Button(viewModel.isMuted ? "Unmute Conversation" : "Mute Conversation") {
            viewModel.toggleMute()
        }
    }

    private var conversationHeaderTitle: some View {
        Group {
            if viewModel.showsDirectMessageActions, let profileID = viewModel.peerProfileID {
                Button {
                    openPeerProfile(profileID)
                } label: {
                    conversationHeaderTitleContent
                }
                .buttonStyle(.experiencePlain)
                .accessibilityLabel("View \(viewModel.title)'s profile")
                .accessibilityHint("Opens profile")
            } else if viewModel.showsGroupConversationActions {
                Button {
                    openGroupMembers()
                } label: {
                    conversationHeaderTitleContent
                }
                .buttonStyle(.experiencePlain)
                .accessibilityLabel("Group members")
                .accessibilityHint("Opens member list")
            } else {
                conversationHeaderTitleContent
            }
        }
        .accessibilityIdentifier("conversation.header")
    }

    private var conversationHeaderTitleContent: some View {
        HStack(spacing: ExperienceSpacing.xs) {
            if viewModel.showsGroupConversationActions {
                GroupConversationAvatarView(
                    avatar: viewModel.conversation?.avatar,
                    imagePipeline: imagePipeline,
                    size: 28
                )
            } else if viewModel.showsDirectMessageActions {
                directMessageHeaderAvatar
            }
            VStack(spacing: 1) {
                Text(viewModel.title)
                    .experienceStyle(.headline, color: colors.primaryText)
                    .lineLimit(1)
                if let subtitle = viewModel.subtitle {
                    Text(subtitle)
                        .experienceStyle(.caption2, color: colors.tertiaryText)
                        .lineLimit(1)
                }
            }
        }
        .contentShape(Rectangle())
        .padding(.horizontal, ExperienceSpacing.xs)
        .padding(.vertical, 2)
    }

    @ViewBuilder
    private var directMessageHeaderAvatar: some View {
        let headerAvatarSize: CGFloat = 28
        if let profile = viewModel.peerProfile {
            FollowListAvatarView(
                profile: profile,
                imagePipeline: imagePipeline,
                size: headerAvatarSize,
                debugSurface: "conversationHeader"
            )
            .accessibilityHidden(true)
        } else {
            ExperienceAvatar(
                initials: ProfileDisplay.initials(
                    displayName: viewModel.title,
                    username: viewModel.conversation?.peerUsername ?? ""
                ),
                image: nil,
                size: headerAvatarSize
            )
            .accessibilityHidden(true)
        }
    }

    private func openPeerProfile(_ profileID: ProfileID) {
        ExperienceHaptics.play(.selection)
        navigationCoordinator?.pushMessages(.profile(profileID))
    }

    private func openGroupMembers() {
        ExperienceHaptics.play(.selection)
        showsGroupMembers = true
    }

    private var blockedComposerBanner: some View {
        Text(viewModel.blockedByMe
            ? "You blocked this user. Unblock them to send messages."
            : "Messaging is unavailable while this user is blocked.")
            .experienceStyle(.footnote, color: colors.secondaryText)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, ExperienceSpacing.md)
            .padding(.vertical, ExperienceSpacing.sm)
            .background(colors.navigationBackground.opacity(0.96))
            .accessibilityIdentifier("conversation.blockedBanner")
    }

    private var selectionActionBar: some View {
        HStack {
            Spacer()
            Button(role: .destructive) {
                viewModel.requestDeleteSelectedMessages()
            } label: {
                Text("Delete")
                    .font(.body.weight(.semibold))
                    .frame(maxWidth: .infinity)
            }
            .disabled(viewModel.selectedDeletableMessages.isEmpty)
            .accessibilityIdentifier("conversation.selection.delete")
            Spacer()
        }
        .padding(.horizontal, ExperienceSpacing.md)
        .padding(.vertical, ExperienceSpacing.sm)
        .experienceChromeBarBackground()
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

    private func handleInitialScrollGeometry(_ sample: ScrollLayoutSample, proxy: ScrollViewProxy) {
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
            if userReleasedInitialPin {
                return
            }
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
        sample: ScrollLayoutSample,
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
            conversationID: viewModel.conversationID,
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
            conversationID: viewModel.conversationID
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

    private func incomingMessageReportAction(for bubble: ConversationBubbleItem) -> (() -> Void)? {
        guard !bubble.isOutgoing else { return nil }
        return {
            ExperienceHaptics.play(.selection)
            ContentReportSupport.presentDirectMessage(
                message: bubble.message,
                presenter: appEnvironment.contentReportPresenter
            )
        }
    }
}
