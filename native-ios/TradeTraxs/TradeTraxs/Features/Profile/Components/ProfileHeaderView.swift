import SwiftUI
import UIKit

struct ProfileHeaderView: View {
    /// Bound directly so avatar / name / username refresh when the content store updates.
    @Bindable var store: ProfileContentStore
    @Bindable var viewModel: ProfileHeaderViewModel

    @Environment(\.themeColors) private var colors
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.appEnvironment) private var appEnvironment
    @Bindable private var contextualTour = ContextualTourCoordinator.shared
    @Bindable private var liveDiscovery = LiveBroadcastDiscoverySessionStore.shared

    var body: some View {
        Group {
            if let profile = store.profile {
                loadedHeader(profile)
            } else if store.showsHeaderLoadingPresentation {
                ProfileHeaderSkeleton(showsOwnerTradeRoomTourTarget: store.isOwner)
            } else {
                errorState
            }
        }
        .animation(
            ExperienceMotion.preferred(ExperienceMotion.navigation, reduceMotion: reduceMotion),
            value: store.profile?.id
        )
        .alert(
            "Couldn’t update block",
            isPresented: Binding(
                get: { viewModel.blockErrorMessage != nil },
                set: { if !$0 { viewModel.blockErrorMessage = nil } }
            )
        ) {
            Button("OK", role: .cancel) {
                viewModel.blockErrorMessage = nil
            }
        } message: {
            Text(viewModel.blockErrorMessage ?? "")
        }
        .confirmationDialog(
            viewModel.blockConfirmationTitle,
            isPresented: $viewModel.showsBlockConfirmation,
            titleVisibility: .visible
        ) {
            Button(viewModel.blockedByMe ? "Unblock" : "Block", role: viewModel.blockedByMe ? nil : .destructive) {
                Task { await viewModel.confirmBlockToggle() }
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text(viewModel.blockConfirmationMessage)
        }
        .confirmationDialog(
            "Unfollow @\(store.profile?.username ?? "")?",
            isPresented: $viewModel.pendingUnfollowConfirm,
            titleVisibility: .visible
        ) {
            Button("Unfollow", role: .destructive) {
                Task { await viewModel.confirmUnfollow() }
            }
            Button("Cancel", role: .cancel) {
                viewModel.pendingUnfollowConfirm = false
            }
        }
        .onAppear {
            LiveBroadcastDiscoverySessionStore.shared.beginDiscoveryPresence()
            store.consumeCreatedRoomFromIntent()
            acknowledgeProfileIdentityWalkthroughIfNeeded()
            viewModel.refreshLiveDiscoveryIfNeeded()
        }
        .onDisappear {
            LiveBroadcastDiscoverySessionStore.shared.endDiscoveryPresence()
        }
        .onChange(of: liveDiscovery.items) { _, _ in
            _ = viewModel.profileLivePresentation()
        }
        .onChange(of: contextualTour.stepRevision) { _, _ in
            acknowledgeProfileIdentityWalkthroughIfNeeded()
        }
        .onChange(of: contextualTour.phase) { _, _ in
            acknowledgeProfileIdentityWalkthroughIfNeeded()
        }
        .onChange(of: store.profile?.id) { _, _ in
            acknowledgeProfileIdentityWalkthroughIfNeeded()
        }
        .onChange(of: store.showsHeaderLoadingPresentation) { _, loading in
            guard !loading else { return }
            acknowledgeProfileIdentityWalkthroughIfNeeded()
        }
        .fullScreenCover(isPresented: $viewModel.showsProfilePictureViewer) {
            FullScreenZoomableImageViewer(
                reference: viewModel.profilePictureViewerReference ?? store.profile?.avatar,
                purpose: .profileAvatar,
                imagePipeline: appEnvironment.data.imagePipeline,
                navigationTitle: "Profile Photo",
                closeStyle: .closeIcon,
                closeAccessibilityIdentifier: "profile.avatarViewer.close",
                rootAccessibilityIdentifier: "profile.avatarViewer"
            )
        }
    }

    /// S15: `beginPreparing` clears hydration while the header may already be on screen (no second `onAppear`).
    private func acknowledgeProfileIdentityWalkthroughIfNeeded() {
        guard contextualTour.phase == .preparing,
              contextualTour.spotlightTarget == .profileIdentity,
              store.profile != nil
        else { return }
        contextualTour.noteProfileIdentityHeaderHydrated()
    }

    @ViewBuilder
    private func loadedHeader(_ profile: Profile) -> some View {
        let stats = store.stats

        VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
            if store.isOwner, ExploreModeSupport.isActive {
                GuestModeShowcaseProfileBanner()
            }

            VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
                profileIdentityAndStats(profile, stats: stats)

                if let bio = profile.bio?.trimmingCharacters(in: .whitespacesAndNewlines), !bio.isEmpty {
                    Text(bio)
                        .font(.system(.subheadline, design: .default))
                        .foregroundStyle(colors.primaryText)
                        .lineSpacing(3)
                        .lineLimit(ProfileBioPolicy.maximumLines)
                        .fixedSize(horizontal: false, vertical: true)
                        .accessibilityIdentifier("profile.bio")
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .contextualTourTarget(.profileIdentity)
            .onAppear {
                acknowledgeProfileIdentityWalkthroughIfNeeded()
            }

            ProfileActionRow(
                mode: viewModel.actionMode,
                onEdit: viewModel.actionMode == .guestShowcase
                    ? viewModel.exitGuestToCreateAccount
                    : viewModel.openEditProfile,
                onShare: viewModel.presentShare,
                onCreateTradeRoom: viewModel.createTradeRoom,
                onViewTradeRoom: viewModel.openTradeRoom,
                onFollow: viewModel.followAction,
                onMessage: viewModel.openMessage,
                onTradeRoom: viewModel.openTradeRoom,
                isMessaging: viewModel.isOpeningMessage,
                canMessage: viewModel.canMessage
            )

            if store.isOwner, !ExploreModeSupport.isActive {
                ProfileOwnerTradeRoomTourAnchor {
                    ProfileTradeRoomDestinationRow(
                        title: store.hasTradeRoom ? "View Trade Room" : "Create Trade Room",
                        accessibilityIdentifier: store.hasTradeRoom
                            ? "profile.viewTradeRoom"
                            : "profile.createTradeRoom",
                        action: store.hasTradeRoom ? viewModel.openTradeRoom : viewModel.createTradeRoom
                    )
                }
            } else if store.canShowVisitorTradeRoomCTA {
                ProfileTradeRoomDestinationRow(action: viewModel.openTradeRoom)
            }
        }
        .sheet(item: $viewModel.shareTarget) { target in
            SharedContentShareSheet(
                target: target,
                data: appEnvironment.data,
                onClose: { viewModel.shareTarget = nil }
            )
        }
    }

    /// Identity block + header statistics, single App Walkthrough spotlight.
    @ViewBuilder
    private func profileIdentityAndStats(_ profile: Profile, stats: ProfileStats?) -> some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xs) {
            identityBlock(profile, stats: stats)
            ProfileStatisticsRow(metrics: ProfileDisplay.headerMetrics(
                from: stats,
                contentLocked: store.isContentLocked
            ))
        }
    }

    /// Avatar + name / username / metadata / followers as one identity block.
    @ViewBuilder
    private func identityBlock(_ profile: Profile, stats: ProfileStats?) -> some View {
        HStack(alignment: .center, spacing: ExperienceSpacing.md) {
            profileAvatar(profile)

            VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
                HStack(spacing: ExperienceSpacing.xxs) {
                    Text(profile.displayName)
                        .font(.system(.title3, design: .rounded).weight(.semibold))
                        .foregroundStyle(colors.primaryText)
                        .lineLimit(2)
                        .accessibilityAddTraits(.isHeader)
                        .accessibilityIdentifier("profile.displayName")

                    ProfileTradeTraxsIdentityBadge(profile: profile, size: .standard)
                }

                Text("@\(profile.username)")
                    .font(.system(.subheadline, design: .default))
                    .foregroundStyle(colors.secondaryText)
                    .lineLimit(1)
                    .accessibilityIdentifier("profile.username")

                if store.followsYou, !store.isOwner {
                    Text("Follows you")
                        .font(.system(.caption, design: .default).weight(.medium))
                        .foregroundStyle(colors.tertiaryText)
                        .accessibilityIdentifier("profile.followsYou")
                }

                if let line = ProfileDisplay.metadataLine(for: profile) {
                    Text(line)
                        .experienceStyle(.footnote, color: colors.tertiaryText)
                        .lineLimit(2)
                        .minimumScaleFactor(0.85)
                        .accessibilityLabel(line.replacingOccurrences(of: " · ", with: ", "))
                        .accessibilityIdentifier("profile.metadata")
                }

                socialSummaryRow(
                    followers: stats?.followerCount ?? 0,
                    following: stats?.followingCount ?? 0
                )
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .contextMenu {
            Button {
                _ = ExperienceClipboard.copy("@\(profile.username)")
                ExperienceHaptics.play(.success)
            } label: {
                Label("Copy Username", systemImage: "doc.on.doc")
            }
            Button {
                viewModel.presentShare()
            } label: {
                Label("Share Profile", systemImage: "square.and.arrow.up")
            }
        }
    }

    @ViewBuilder
    private func profileAvatar(_ profile: Profile) -> some View {
        let avatarSize: CGFloat = 88
        let live = viewModel.profileLivePresentation()
        let hasViewableStory = store.activeStory != nil
        let showsUnreadStoryRing = ActiveStorySemantics.authorHasUnviewedStories(
            authorID: profile.id,
            catalog: store.activeStories,
            hasViewed: { StoryViewerViewRecords.shared.hasViewed($0) }
        )
        let hasProfilePhoto = profile.avatar.map {
            !$0.id.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        } ?? false
        let storyRing: BroadcastLiveAvatarView.StoryRingMode = {
            guard hasViewableStory, !live.isLive else { return .none }
            return showsUnreadStoryRing ? .unread : .seen
        }()

        ZStack(alignment: .bottomTrailing) {
            ZStack(alignment: .topLeading) {
                ProfileHeaderAvatarControl(
                    profile: profile,
                    store: store,
                    viewModel: viewModel,
                    avatarSize: avatarSize,
                    live: live,
                    storyRing: storyRing,
                    hasViewableStory: hasViewableStory,
                    hasProfilePhoto: hasProfilePhoto
                )

                if live.isLive, hasViewableStory, let story = store.activeStory {
                    Button {
                        viewModel.openViewerStory(story)
                    } label: {
                        Image(systemName: "circle.hexagongrid.fill")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundStyle(.white)
                            .padding(5)
                            .background(
                                Circle()
                                    .fill(
                                        LinearGradient(
                                            colors: StoryAvatarRingStroke.activeRingGradient,
                                            startPoint: .bottomLeading,
                                            endPoint: .topTrailing
                                        )
                                    )
                            )
                            .overlay(Circle().stroke(colors.backgroundPrimary, lineWidth: 1.5))
                    }
                    .buttonStyle(.experiencePlain)
                    .offset(x: -2, y: -2)
                    .accessibilityLabel(store.isOwner ? "View your story" : "View story")
                    .accessibilityIdentifier("profile.avatar.storyShortcut")
                }
            }

            if store.isOwner, !live.isLive {
                Button(action: viewModel.openCreateStory) {
                    StoryAddPlusBadge()
                }
                .buttonStyle(.experiencePlain)
                .accessibilityLabel("Add story")
                .accessibilityIdentifier("profile.story.add")
            }
        }
    }

    private func socialSummaryRow(followers: Int, following: Int) -> some View {
        HStack(spacing: 4) {
            Button(action: viewModel.openFollowers) {
                Text("\(ProfileDisplay.compactCount(followers)) Followers")
                    .font(.system(.footnote, design: .default).weight(.medium))
                    .foregroundStyle(colors.secondaryText)
            }
            .buttonStyle(.experiencePlain)
            .accessibilityIdentifier("profile.followers")

            Text("•")
                .font(.system(.footnote, design: .default).weight(.medium))
                .foregroundStyle(colors.tertiaryText)
                .accessibilityHidden(true)

            Button(action: viewModel.openFollowing) {
                Text("\(ProfileDisplay.compactCount(following)) Following")
                    .font(.system(.footnote, design: .default).weight(.medium))
                    .foregroundStyle(colors.secondaryText)
            }
            .buttonStyle(.experiencePlain)
            .accessibilityIdentifier("profile.following")
        }
        .lineLimit(1)
        .padding(.top, 2)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("profile.socialSummary")
    }

    private var errorState: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.md) {
            ExperienceErrorState(
                title: "Couldn’t load profile",
                message: store.errorMessage ?? "Check your connection and try again.",
                retryTitle: "Retry",
                onRetry: { viewModel.retry() }
            )
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct ProfileHeaderAvatarControl: View {
    let profile: Profile
    @Bindable var store: ProfileContentStore
    @Bindable var viewModel: ProfileHeaderViewModel
    let avatarSize: CGFloat
    let live: ProfileHeaderViewModel.ProfileLivePresentation
    let storyRing: BroadcastLiveAvatarView.StoryRingMode
    let hasViewableStory: Bool
    let hasProfilePhoto: Bool

    @State private var suppressTapAfterLongPress = false

    var body: some View {
        Button {
            guard !suppressTapAfterLongPress else {
                suppressTapAfterLongPress = false
                return
            }
            if live.isLive {
                viewModel.openProfileLive()
            } else if hasViewableStory, let story = store.activeStory {
                viewModel.openViewerStory(story)
            } else if hasProfilePhoto {
                viewModel.openProfilePictureViewer(avatar: profile.avatar)
            }
        } label: {
            BroadcastLiveAvatarView(
                profile: profile,
                avatarSize: avatarSize,
                isLive: live.isLive,
                storyRing: storyRing,
                avatarImage: store.avatarImage,
                initials: store.initials
            )
        }
        .buttonStyle(.experiencePlain)
        .contentShape(Circle())
        .simultaneousGesture(
            LongPressGesture(minimumDuration: 0.45, maximumDistance: 12)
                .onEnded { _ in
                    guard hasProfilePhoto else { return }
                    suppressTapAfterLongPress = true
                    ExperienceHaptics.play(.impactMedium)
                    viewModel.openProfilePictureViewer(avatar: profile.avatar, playSelectionHaptic: false)
                }
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibilityLabel)
        .accessibilityHint(accessibilityHint)
        .accessibilityValue(hasProfilePhoto ? "has-photo" : "no-photo")
        .accessibilityIdentifier(accessibilityIdentifier)
        .accessibilityActions {
            if hasProfilePhoto {
                Button("View profile photo") {
                    viewModel.openProfilePictureViewer(avatar: profile.avatar)
                }
            }
            if live.isLive {
                Button("View livestream") {
                    viewModel.openProfileLive()
                }
            }
            if hasViewableStory, let story = store.activeStory {
                Button(store.isOwner ? "View your story" : "View story") {
                    viewModel.openViewerStory(story)
                }
            }
        }
    }

    private var accessibilityIdentifier: String {
        if live.isLive { return "profile.avatar.live" }
        if hasViewableStory { return "profile.avatar.story" }
        return "profile.avatar"
    }

    private var accessibilityLabel: String {
        if live.isLive {
            return store.isOwner ? "Return to your livestream" : "Watch @\(profile.username) live"
        }
        if hasViewableStory {
            return store.isOwner ? "View your story" : "View @\(profile.username)'s story"
        }
        return "\(profile.displayName) profile photo"
    }

    private var accessibilityHint: String {
        if live.isLive, hasViewableStory, hasProfilePhoto {
            return "Double tap to open the livestream. Long press for profile photo. Use the story control for the active story."
        }
        if live.isLive, hasProfilePhoto {
            return "Double tap to open the livestream. Long press for profile photo."
        }
        if live.isLive {
            return "Double tap to open the livestream."
        }
        if hasViewableStory, hasProfilePhoto {
            return "Double tap to view story. Long press to view profile photo."
        }
        if hasViewableStory {
            return "Double tap to view story."
        }
        if hasProfilePhoto {
            return "Opens full screen profile photo."
        }
        return ""
    }
}

