import SwiftUI

/// Permanent Post detail destination, same hierarchy as Trade Detail.
struct PostDetailView: View {
    @State private var viewModel: PostDetailViewModel
    @State private var contentRevealed = false
    @State private var showsDeleteConfirm = false
    @State private var showsShareSheet = false
    private let imagePipeline: any ImagePipeline
    private let data: DataEnvironment

    @Environment(\.themeColors) private var colors
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(
        postID: PostID,
        loadSource: PostDetailLoadSource,
        data: DataEnvironment,
        navigationCoordinator: NavigationCoordinator
    ) {
        _viewModel = State(
            initialValue: PostDetailViewModel(
                postID: postID,
                loadSource: loadSource,
                profiles: data.profiles,
                feed: data.feed,
                session: data.session,
                imagePipeline: data.imagePipeline,
                cache: data.detailCache,
                navigationCoordinator: navigationCoordinator
            )
        )
        self.imagePipeline = data.imagePipeline
        self.data = data
    }

    var body: some View {
        Group {
            switch viewModel.phase {
            case .loading where viewModel.post == nil:
                ExperienceLoadingOverlay(label: "Loading post")
            case .failed(let failure) where viewModel.post == nil:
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
            contentKind: viewModel.loadSource == .feedPost ? "post" : "profile_post",
            contentID: viewModel.postID.rawValue,
            surface: "detail"
        )
        .experienceNavigationTitle("Post")
        .liveVoiceTopSessionChrome()
        .toolbar(.hidden, for: .tabBar)
        .task {
            viewModel.loadIfNeeded()
            let target: InteractionTarget = switch viewModel.loadSource {
            case .feedPost: .feedPost(viewModel.postID)
            case .profilePost: .profilePost(viewModel.postID)
            }
            data.engagementStore.prefetch([target])
            if let vaultRef = VaultContentRef.from(target) {
                data.vaultStore.prefetch([vaultRef])
            }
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
        .confirmationDialog(
            "Delete Post?",
            isPresented: $showsDeleteConfirm,
            titleVisibility: .visible
        ) {
            Button("Delete Post", role: .destructive) {
                Task {
                    _ = await viewModel.deletePost()
                }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("This can’t be undone.")
        }
        .alert(
            "Couldn't delete post",
            isPresented: Binding(
                get: { viewModel.deleteErrorMessage != nil },
                set: { if !$0 { viewModel.clearDeleteError() } }
            )
        ) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(viewModel.deleteErrorMessage ?? "")
        }
        .sheet(isPresented: $showsShareSheet) {
            if let post = viewModel.post, let url = DetailContentLink.post(post.id).url {
                PostDetailShareSheet(items: [postShareText(post), url])
            }
        }
        .accessibilityIdentifier("detail.post.root")
    }

    private func postShareText(_ post: Post) -> String {
        let body = post.body.trimmingCharacters(in: .whitespacesAndNewlines)
        if body.isEmpty { return "Post on TradeTraxs" }
        return String(body.prefix(120))
    }

    @ViewBuilder
    private var content: some View {
        Group {
            if let post = viewModel.post {
                CommentsDetailChrome(
                    target: interactionTarget(for: post),
                    contentOwnerUserID: post.authorProfileID.rawValue,
                    data: data
                ) { commentsVM, currentUserID, _ in
                    postScroll(
                        post: post,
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
    private func postScroll(
        post: Post,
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
                            relativePostedAt: post.createdAt,
                            isOwner: viewModel.isOwner,
                            contentLink: .post(post.id),
                            ownerProfileID: post.authorProfileID,
                            shareText: {
                                let body = post.body.trimmingCharacters(in: .whitespacesAndNewlines)
                                if body.isEmpty { return "Post on TradeTraxs" }
                                return String(body.prefix(120))
                            }(),
                            deleteTitle: "Delete Post",
                            onDelete: viewModel.isOwner ? {
                                ExperienceHaptics.play(.warning)
                                showsDeleteConfirm = true
                            } : nil,
                            onOpenAuthor: { viewModel.openAuthor() },
                            vaultRef: vaultContentRef(for: post),
                            accessibilityIdentifier: "detail.post.identity"
                        )
                        .padding(.horizontal, ExperienceSpacing.lg)
                        .padding(.top, ExperienceSpacing.sm)
                        .padding(.bottom, ExperienceSpacing.md)

                        if !post.media.isEmpty {
                            mediaCarousel(post)
                            postEngagementBar(post, scrollProxy: proxy)
                                .padding(.horizontal, ExperienceSpacing.lg)
                                .padding(.top, ExperienceSpacing.xxs)
                        }

                    postBody(
                        post,
                        scrollProxy: proxy,
                        showsMediaEngagement: !post.media.isEmpty,
                        commentsVM: commentsVM,
                        currentUserID: currentUserID
                    )
                    .padding(.horizontal, ExperienceSpacing.lg)
                    .padding(.top, post.media.isEmpty ? ExperienceSpacing.sm : ExperienceSpacing.xs)
                    .padding(.bottom, ExperienceSpacing.xl)
                }
            }
            .scrollDismissesKeyboard(.interactively)
            .commentThreadScrollSupport(
                viewModel: commentsVM,
                scrollProxy: proxy,
                reduceMotion: reduceMotion
            )
            .detailCommentsScrollOnOpen(
                intent: .post(viewModel.postID),
                anchorID: Self.commentsAnchorID,
                isContentReady: true,
                contentRevealed: contentRevealed,
                detailCache: data.detailCache,
                scrollProxy: proxy,
                reduceMotion: reduceMotion
            )
        }
    }

    private func postBody(
        _ post: Post,
        scrollProxy: ScrollViewProxy,
        showsMediaEngagement: Bool,
        commentsVM: CommentsViewModel,
        currentUserID: ProfileID?
    ) -> some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
            if post.media.isEmpty {
                caption(post)
                roomShareCard(post)
                postEngagementBar(post, scrollProxy: scrollProxy)
            }

            if showsMediaEngagement {
                caption(post)
                roomShareCard(post)
            }

            CommentsSectionView(
                viewModel: commentsVM,
                currentUserID: currentUserID,
                imagePipeline: imagePipeline
            )
            .id(Self.commentsAnchorID)
        }
    }

    private func postEngagementBar(_ post: Post, scrollProxy: ScrollViewProxy) -> some View {
        EngagementBar(
            target: interactionTarget(for: post),
            store: data.engagementStore,
            vaultStore: data.vaultStore,
            onCommentTap: {
                withAnimation(
                    ExperienceMotion.preferred(ExperienceMotion.selection, reduceMotion: reduceMotion)
                ) {
                    scrollProxy.scrollTo(Self.commentsAnchorID, anchor: .top)
                }
            },
            onShareTap: { showsShareSheet = true },
            vaultRef: vaultContentRef(for: post)
        )
    }

    private func interactionTarget(for post: Post) -> InteractionTarget {
        switch viewModel.loadSource {
        case .feedPost: return .feedPost(post.id)
        case .profilePost: return .profilePost(post.id)
        }
    }

    private func vaultContentRef(for post: Post) -> VaultContentRef {
        switch viewModel.loadSource {
        case .feedPost:
            return VaultContentRef(contentType: .feedPost, contentID: post.id.rawValue)
        case .profilePost:
            return VaultContentRef(contentType: .profilePost, contentID: post.id.rawValue)
        }
    }

    @ViewBuilder
    private func mediaCarousel(_ post: Post) -> some View {
        if post.media.count == 1 {
            InteractiveImageView(
                mediaID: post.id.rawValue,
                reference: post.media[0],
                purpose: .postImage,
                imagePipeline: imagePipeline,
                emptyIcon: .photo,
                accessibilityIdentifier: "detail.post.media",
                deliveryQuality: .feedDetail,
                auditSurface: "detail",
                onDoubleTapLike: {
                    Task { await data.engagementStore.ensureLiked(on: interactionTarget(for: post)) }
                }
            )
        } else {
            TabView {
                ForEach(Array(post.media.enumerated()), id: \.offset) { index, media in
                    InteractiveImageView(
                        mediaID: "\(post.id.rawValue)-\(index)",
                        reference: media,
                        purpose: .postImage,
                        imagePipeline: imagePipeline,
                        emptyIcon: .photo,
                        accessibilityIdentifier: "detail.post.media.\(index)",
                        deliveryQuality: .feedDetail,
                        auditSurface: "detail",
                        onDoubleTapLike: {
                            Task { await data.engagementStore.ensureLiked(on: interactionTarget(for: post)) }
                        }
                    )
                }
            }
            .tabViewStyle(.page(indexDisplayMode: .automatic))
            .frame(maxWidth: .infinity)
            .frame(minHeight: 200)
            .accessibilityIdentifier("detail.post.media")
        }
    }

    @ViewBuilder
    private func roomShareCard(_ post: Post) -> some View {
        if let share = post.roomShare {
            FeedRoomShareCard(share: share)
        }
    }

    @ViewBuilder
    private func caption(_ post: Post) -> some View {
        let body = post.body.trimmingCharacters(in: .whitespacesAndNewlines)
        if !body.isEmpty {
            Text(body)
                .experienceStyle(.body, color: colors.primaryText)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityIdentifier("detail.post.caption")
        }
    }

    private static let commentsAnchorID = "detail.post.comments"
}

private struct PostDetailShareSheet: UIViewControllerRepresentable {
    let items: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }

    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}
