import SwiftUI

/// Global Feed — discoverable public livestreams (no section heading).
struct FeedGlobalLiveBroadcastsRow: View {
    let broadcasts: [ExploreLiveTraderNow]
    let imagePipeline: any ImagePipeline
    let detailCache: DetailPresentationCache
    let onWatch: (ExploreLiveTraderNow) -> Void

    @Environment(\.themeColors) private var colors

    private let avatarSize: CGFloat = 58

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(alignment: .top, spacing: ExperienceSpacing.md) {
                ForEach(broadcasts) { item in
                    liveBubble(item)
                }
            }
            .padding(.horizontal, ExperienceSpacing.md)
            .padding(.vertical, ExperienceSpacing.sm)
        }
        .accessibilityIdentifier("feed.global.liveBroadcasts")
    }

    private func liveBubble(_ item: ExploreLiveTraderNow) -> some View {
        let profile = resolvedProfile(for: item)
        let username = profile.username.trimmingCharacters(in: .whitespacesAndNewlines).nonEmpty
            ?? profile.displayName

        return Button {
            onWatch(item)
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
        .accessibilityIdentifier("feed.global.live.\(item.broadcasterProfileID.rawValue)")
    }

    private func resolvedProfile(for item: ExploreLiveTraderNow) -> Profile {
        let base = item.presentationProfile()
        if let cached = detailCache.profile(id: item.broadcasterProfileID) {
            return base.mergingCachedPresentation(with: cached)
        }
        return base
    }
}

private extension String {
    var nonEmpty: String? {
        isEmpty ? nil : self
    }
}