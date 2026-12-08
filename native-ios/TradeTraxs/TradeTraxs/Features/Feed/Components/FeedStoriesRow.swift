import SwiftUI

/// Instagram-style Stories strip, circular avatars with unread rings.
struct FeedStoriesRow: View {
    let stories: [Story]
    let liveBroadcasts: [ExploreLiveTraderNow]
    let viewerID: ProfileID?
    let detailCache: DetailPresentationCache
    let imagePipeline: any ImagePipeline
    let onAddStory: () -> Void
    let onOpen: (Story) -> Void
    let onWatchLive: (ExploreLiveTraderNow) -> Void

    @Environment(\.themeColors) private var colors

    private let avatarSize: CGFloat = 58

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(alignment: .top, spacing: ExperienceSpacing.md) {
                if let viewerID {
                    viewerStoryBubble(viewerID: viewerID)
                }
                ForEach(liveBroadcasts) { item in
                    liveBroadcastBubble(item)
                }
                ForEach(otherStories) { story in
                    storyBubble(story)
                }
            }
            .padding(.horizontal, ExperienceSpacing.md)
            .padding(.vertical, ExperienceSpacing.sm)
        }
        .accessibilityIdentifier("feed.stories")
    }

    private var viewerStory: Story? {
        guard let viewerID else { return nil }
        return stories.first { $0.authorProfileID == viewerID }
    }

    private var storyCatalog: [Story] {
        let fromStore = FeedStoriesCatalogStore.shared.catalog
        if !fromStore.isEmpty { return fromStore }
        return stories
    }

    private var otherStories: [Story] {
        guard let viewerID else { return stories }
        return stories.filter { $0.authorProfileID != viewerID }
    }

    private func liveBroadcastBubble(_ item: ExploreLiveTraderNow) -> some View {
        let profile = resolvedProfile(for: item)
        let username = profile.username.trimmingCharacters(in: .whitespacesAndNewlines).nonEmpty
            ?? profile.displayName

        return Button {
            onWatchLive(item)
        } label: {
            VStack(spacing: ExperienceSpacing.xs) {
                BroadcastLiveAvatarView(
                    profile: profile,
                    avatarSize: avatarSize,
                    isLive: true,
                    imagePipeline: imagePipeline
                )
                Text(username)
                    .experienceStyle(.caption, color: colors.primaryText)
                    .lineLimit(1)
                    .frame(width: 72)
            }
        }
        .buttonStyle(.experiencePlain)
        .accessibilityLabel("Live stream from \(username)")
        .accessibilityIdentifier("feed.story.live.\(item.broadcasterProfileID.rawValue)")
    }

    private func resolvedProfile(for item: ExploreLiveTraderNow) -> Profile {
        let base = item.presentationProfile()
        if let cached = detailCache.profile(id: item.broadcasterProfileID) {
            return base.mergingCachedPresentation(with: cached)
        }
        return base
    }

    private func viewerStoryBubble(viewerID: ProfileID) -> some View {
        let profile = detailCache.profile(id: viewerID)
            ?? FollowListFixtures.profile(id: viewerID)
        let trimmedUsername = profile?.username.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let username = trimmedUsername.isEmpty
            ? (profile?.displayName ?? "You")
            : trimmedUsername
        let hasActiveStory = viewerStory != nil
        let label = hasActiveStory ? username : "Add Story"

        return VStack(spacing: ExperienceSpacing.xs) {
            ZStack(alignment: .bottomTrailing) {
                Button {
                    if let story = viewerStory {
                        onOpen(story)
                    } else {
                        onAddStory()
                    }
                } label: {
                    ZStack {
                        if hasActiveStory {
                            StoryAvatarRingStroke(
                                isHighlighted: authorShowsUnreadRing(viewerID),
                                diameter: StoryAvatarRingStroke.ringDiameter(avatarSize: 58)
                            )
                        } else {
                            Circle()
                                .strokeBorder(
                                    style: StrokeStyle(lineWidth: 1.5, dash: [4, 3])
                                )
                                .foregroundStyle(colors.border)
                                .frame(width: 68, height: 68)
                        }

                        if let profile {
                            FollowListAvatarView(
                                profile: profile,
                                imagePipeline: imagePipeline,
                                size: 58
                            )
                        } else {
                            ExperienceAvatar(initials: String(username.prefix(2)).uppercased(), size: 58)
                        }
                    }
                }
                .buttonStyle(.experiencePlain)
                .accessibilityLabel(hasActiveStory ? "View your story" : "Add story")

                Button(action: onAddStory) {
                    StoryAddPlusBadge()
                }
                .buttonStyle(.experiencePlain)
                .accessibilityLabel("Add story")
                .accessibilityIdentifier("feed.story.add")
            }

            Text(label)
                .experienceStyle(.caption, color: colors.primaryText)
                .lineLimit(1)
                .frame(width: 72)
        }
    }

    private func storyBubble(_ story: Story) -> some View {
        let profile = detailCache.profile(id: story.authorProfileID)
            ?? FollowListFixtures.profile(id: story.authorProfileID)
        let trimmedUsername = profile?.username.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let username = trimmedUsername.isEmpty
            ? (profile?.displayName ?? "trader")
            : trimmedUsername

        return Button {
            onOpen(story)
        } label: {
            VStack(spacing: ExperienceSpacing.xs) {
                ZStack {
                    ring(for: story)
                        .frame(width: 68, height: 68)

                    if let profile {
                        FollowListAvatarView(
                            profile: profile,
                            imagePipeline: imagePipeline,
                            size: 58
                        )
                    } else {
                        ExperienceAvatar(initials: String(username.prefix(2)).uppercased(), size: 58)
                    }
                }

                Text(username)
                    .experienceStyle(.caption, color: colors.primaryText)
                    .lineLimit(1)
                    .frame(width: 72)
            }
        }
        .buttonStyle(.experiencePlain)
        .accessibilityIdentifier("feed.story.\(story.id.rawValue)")
        .accessibilityLabel("Story from \(username)")
    }

    @ViewBuilder
    private func ring(for story: Story) -> some View {
        StoryAvatarRingStroke(
            isHighlighted: authorShowsUnreadRing(story.authorProfileID),
            diameter: StoryAvatarRingStroke.ringDiameter(avatarSize: 58)
        )
    }

    private func authorShowsUnreadRing(_ authorID: ProfileID) -> Bool {
        ActiveStorySemantics.authorHasUnviewedStories(
            authorID: authorID,
            catalog: storyCatalog,
            hasViewed: { StoryViewerViewRecords.shared.hasViewed($0) }
        )
    }
}

private extension String {
    var nonEmpty: String? {
        isEmpty ? nil : self
    }
}
