import AVFoundation
import SwiftUI

/// Permanent Clip detail destination, same hierarchy as Trade Detail.
struct ClipDetailView: View {
    @State private var viewModel: ClipDetailViewModel
    private let data: DataEnvironment
    private let navigationCoordinator: NavigationCoordinator

    @Environment(\.themeColors) private var colors
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.tabIsActive) private var tabIsActive
    @State private var showLikeHeart = false
    @State private var contentRevealed = false
    @State private var showsDeleteConfirm = false
    @State private var isDisplayingVideoFrame = false
    @State private var shareTarget: SharedContentShareTarget?

    init(reelID: ReelID, data: DataEnvironment, navigationCoordinator: NavigationCoordinator) {
        _viewModel = State(
            initialValue: ClipDetailViewModel(
                reelID: reelID,
                feed: data.feed,
                trades: data.trades,
                profiles: data.profiles,
                session: data.session,
                storage: data.objectStorage,
                imagePipeline: data.imagePipeline,
                cache: data.detailCache,
                navigationCoordinator: navigationCoordinator
            )
        )
        self.data = data
        self.navigationCoordinator = navigationCoordinator
    }

    var body: some View {
        Group {
            switch viewModel.phase {
            case .loading where viewModel.reel == nil:
                ExperienceLoadingOverlay(label: "Loading clip")
            case .failed(let failure) where viewModel.reel == nil:
                ExperienceErrorState(
                    title: failure.title,
                    message: failure.message,
                    onRetry: failure.isRetryable ? { Task { await viewModel.refresh() } } : nil
                )
            default:
                content
            }
        }
        .experienceScreenBackground()
        .creatorContentImpressionTracked(
            contentKind: "reel",
            contentID: viewModel.reelID.rawValue,
            surface: "detail"
        )
        .experienceNavigationTitle("Clip")
        .toolbar(.hidden, for: .tabBar)
        .toolbar {
            if viewModel.didReachEnd {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Replay") {
                        viewModel.replay()
                    }
                    .accessibilityIdentifier("detail.clip.replay")
                }
            }
        }
        .task {
            viewModel.loadIfNeeded()
            let target = InteractionTarget.reel(viewModel.reelID)
            data.engagementStore.prefetch([target])
            data.vaultStore.prefetch([
                VaultContentRef(contentType: .reel, contentID: viewModel.reelID.rawValue),
            ])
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
        .onDisappear {
            viewModel.tearDown()
        }
        .onChange(of: tabIsActive) { _, isActive in
            if isActive, scenePhase == .active {
                viewModel.resumePlaybackAfterBackground()
            } else {
                viewModel.suspendPlayback(reason: "tabChanged")
            }
        }
        .onChange(of: scenePhase) { _, newPhase in
            if newPhase == .active, tabIsActive {
                viewModel.resumePlaybackAfterBackground()
            } else if newPhase != .active {
                viewModel.suspendPlayback(reason: "appBackgrounded")
            }
        }
        .confirmationDialog(
            "Delete Clip?",
            isPresented: $showsDeleteConfirm,
            titleVisibility: .visible
        ) {
            Button("Delete Clip", role: .destructive) {
                Task {
                    _ = await viewModel.deleteReel()
                }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("This can’t be undone.")
        }
        .alert(
            "Couldn't delete clip",
            isPresented: Binding(
                get: { viewModel.deleteErrorMessage != nil },
                set: { if !$0 { viewModel.clearDeleteError() } }
            )
        ) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(viewModel.deleteErrorMessage ?? "")
        }
        .sheet(item: $shareTarget) { target in
            SharedContentShareSheet(
                target: target,
                data: data,
                onClose: { shareTarget = nil }
            )
        }
        .accessibilityIdentifier("detail.clip.root")
        .onChange(of: TradeJournalMutationStore.shared.revision) { _, _ in
            viewModel.handleJournalMutation()
        }
    }

    @ViewBuilder
    private var content: some View {
        Group {
            if let reel = viewModel.reel {
                CommentsDetailChrome(
                    target: .reel(reel.id),
                    contentOwnerUserID: reel.authorProfileID.rawValue,
                    data: data
                ) { commentsVM, currentUserID, _ in
                    clipScroll(
                        reel: reel,
                        commentsVM: commentsVM,
                        currentUserID: currentUserID
                    )
                }
            }
        }
        .overlay {
            if viewModel.isDeleting {
                ExperienceLoadingSpinner(message: "Deleting…")
                    .padding(ExperienceSpacing.lg)
                    .experienceFloatingPanelBackground(
                        in: RoundedRectangle(cornerRadius: ExperienceRadius.md, style: .continuous)
                    )
            }
        }
    }

    @ViewBuilder
    private func clipScroll(
        reel: Reel,
        commentsVM: CommentsViewModel,
        currentUserID: ProfileID?
    ) -> some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                        DetailIdentityHeader(
                            initials: viewModel.authorInitials,
                            avatar: viewModel.authorAvatar,
                            displayName: viewModel.authorDisplayName,
                            username: viewModel.authorUsername,
                            dateText: "",
                            relativePostedAt: reel.createdAt,
                            isOwner: viewModel.isOwner,
                            contentLink: .reel(reel.id),
                            ownerProfileID: reel.authorProfileID,
                            shareText: {
                                let caption = reel.caption?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
                                if caption.isEmpty { return "Clip on TradeTraxs" }
                                return String(caption.prefix(120))
                            }(),
                            deleteTitle: "Delete Clip",
                            onDelete: viewModel.isOwner ? {
                                ExperienceHaptics.play(.warning)
                                showsDeleteConfirm = true
                            } : nil,
                            vaultRef: VaultContentRef(contentType: .reel, contentID: reel.id.rawValue),
                            accessibilityIdentifier: "detail.clip.identity"
                        )
                        .padding(.horizontal, ExperienceSpacing.lg)
                        .padding(.top, ExperienceSpacing.sm)
                        .padding(.bottom, ExperienceSpacing.md)

                        playerSection
                            .frame(maxWidth: .infinity)
                            .frame(height: min(UIScreen.main.bounds.height * 0.58, 720))
                            .background(colors.primaryBackground)
                            .clipped()
                            .overlay {
                                LikeFeedbackOverlay(isVisible: showLikeHeart, reduceMotion: reduceMotion)
                            }

                        clipBody(
                            reel,
                            scrollProxy: proxy,
                            commentsVM: commentsVM,
                            currentUserID: currentUserID
                        )
                            .padding(.horizontal, ExperienceSpacing.lg)
                            .padding(.top, ExperienceSpacing.md)
                            .padding(.bottom, ExperienceSpacing.xl)
                }
            }
            .scrollDismissesKeyboard(.interactively)
            .commentThreadScrollSupport(
                viewModel: commentsVM,
                scrollProxy: proxy,
                reduceMotion: reduceMotion
            )
        }
    }

    private func clipBody(
        _ reel: Reel,
        scrollProxy: ScrollViewProxy,
        commentsVM: CommentsViewModel,
        currentUserID: ProfileID?
    ) -> some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.lg) {
            VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
                EngagementBar(
                    target: .reel(reel.id),
                    store: data.engagementStore,
                    vaultStore: data.vaultStore,
                    onCommentTap: {
                        withAnimation(
                            ExperienceMotion.preferred(ExperienceMotion.selection, reduceMotion: reduceMotion)
                        ) {
                            scrollProxy.scrollTo(Self.commentsAnchorID, anchor: .top)
                        }
                    },
                    onShareTap: { presentShare(for: reel) },
                    vaultRef: VaultContentRef(contentType: .reel, contentID: reel.id.rawValue)
                )

                if let caption = ReelCaptionDisplay.bodyText(for: reel, cache: data.detailCache) {
                    Text(caption)
                        .experienceStyle(.body, color: colors.primaryText)
                        .fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .accessibilityIdentifier("detail.clip.caption")
                }
            }

            if let linkedTrade = viewModel.resolvedLinkedTrade {
                ClipLinkedTradeSection(
                    trade: linkedTrade,
                    style: .detailBody,
                    displayedClipCaption: displayedClipCaption(for: reel),
                    onOpen: { openLinkedTrade(linkedTrade.id) }
                )
                .accessibilityIdentifier("detail.clip.linkedTrade")
            }

            if viewModel.didReachEnd {
                ExperienceButton(title: "Replay", icon: .sync, kind: .secondary) {
                    viewModel.replay()
                }
            }

            CommentsSectionView(
                viewModel: commentsVM,
                currentUserID: currentUserID,
                imagePipeline: data.imagePipeline
            )
            .id(Self.commentsAnchorID)
        }
    }

    @ViewBuilder
    private var playerSection: some View {
        ZStack {
            if let reel = viewModel.reel {
                FeedClipPosterImage(
                    thumbnail: reel.thumbnail,
                    video: reel.video,
                    imagePipeline: data.imagePipeline,
                    objectStorage: data.objectStorage,
                    contentMode: .fit,
                    allowsVideoFrameExtraction: true
                )
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .opacity(isDisplayingVideoFrame ? 0 : 1)
                .allowsHitTesting(false)
            } else {
                colors.primaryBackground
            }

            if let player = viewModel.player {
                ClipPlayerView(
                    player: player,
                    videoGravity: viewModel.videoPresentation?.playerGravity(for: .clipsPager) ?? .resizeAspect,
                    onDoubleTapLike: {
                        presentLikeFeedback()
                        Task { await data.engagementStore.ensureLiked(on: .reel(viewModel.reelID)) }
                    },
                    onReadyForDisplayChange: { ready in
                        isDisplayingVideoFrame = ready
                    }
                )
                .accessibilityIdentifier("detail.clip.player")

                ClipVideoBufferingOverlay(
                    player: player,
                    suppressWhenUserPaused: false,
                    suppressWhenReachedEnd: viewModel.didReachEnd
                )
            } else if viewModel.reel != nil {
                ExperienceLoadingSpinner(label: "Preparing video")
            }
        }
        .onChange(of: viewModel.player?.currentItem) { _, _ in
            isDisplayingVideoFrame = false
        }
    }

    private func presentLikeFeedback() {
        ExperienceHaptics.play(.impactLight)
        if reduceMotion {
            showLikeHeart = true
            Task { @MainActor in
                try? await Task.sleep(nanoseconds: 280_000_000)
                showLikeHeart = false
            }
            return
        }
        ExperienceMotion.withAnimation(MotionSpring.bouncy.animation, reduceMotion: false) {
            showLikeHeart = true
        }
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: 520_000_000)
            ExperienceMotion.withAnimation(
                MotionCurve.easeOut.animation(duration: .fast),
                reduceMotion: false
            ) {
                showLikeHeart = false
            }
        }
    }

    private static let commentsAnchorID = "detail.clip.comments"

    private func presentShare(for reel: Reel) {
        data.detailCache.seed(reel)
        shareTarget = SharedContentShareTarget.profile(reel: reel, author: viewModel.author)
    }

    private func openLinkedTrade(_ tradeID: TradeID) {
        navigationCoordinator.pushTradeDetail(tradeID, cache: data.detailCache)
    }

    private func displayedClipCaption(for reel: Reel) -> String? {
        ReelCaptionDisplay.bodyText(for: reel, cache: data.detailCache)
    }
}
