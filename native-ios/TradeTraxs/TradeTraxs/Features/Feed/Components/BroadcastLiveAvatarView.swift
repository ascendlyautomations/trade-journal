import SwiftUI

/// Instagram-style LIVE avatar: profile photo, thin red ring, bottom-right LIVE badge; optional story ring behind live ring.
struct BroadcastLiveAvatarView: View {
    enum StoryRingMode {
        case none
        case unread
        case seen
    }

    let profile: Profile
    let avatarSize: CGFloat
    var isLive: Bool
    var storyRing: StoryRingMode = .none
    var imagePipeline: (any ImagePipeline)? = nil
    var avatarImage: Image? = nil
    var initials: String? = nil

    @Environment(\.themeColors) private var colors

    var body: some View {
        let ringDiameter = StoryAvatarRingStroke.ringDiameter(avatarSize: avatarSize)
        ZStack(alignment: .bottomTrailing) {
            ZStack {
                if isLive {
                    Circle()
                        .stroke(Color.red, lineWidth: liveRingLineWidth)
                        .frame(width: ringDiameter, height: ringDiameter)
                }
                switch storyRing {
                case .none:
                    EmptyView()
                case .unread:
                    StoryAvatarRingStroke(isHighlighted: true, diameter: ringDiameter)
                case .seen:
                    StoryAvatarRingStroke(isHighlighted: false, diameter: ringDiameter)
                }
                avatarContent
            }
            if isLive {
                BroadcastLiveBadgeView(scale: badgeScale)
                    .offset(x: badgeOffset, y: badgeOffset)
            }
        }
        .frame(width: ringDiameter, height: ringDiameter)
    }

    @ViewBuilder
    private var avatarContent: some View {
        if let imagePipeline {
            FollowListAvatarView(
                profile: profile,
                imagePipeline: imagePipeline,
                size: avatarSize
            )
        } else {
            ExperienceAvatar(
                initials: initials ?? String(profile.displayName.prefix(2)).uppercased(),
                image: avatarImage,
                size: avatarSize
            )
        }
    }

    private var liveRingLineWidth: CGFloat {
        avatarSize >= 80 ? 2.5 : 2
    }

    private var badgeScale: CGFloat {
        switch avatarSize {
        case ..<52: return 0.85
        case 52..<80: return 1
        default: return 1.1
        }
    }

    private var badgeOffset: CGFloat {
        avatarSize >= 80 ? 2 : 1
    }
}

/// Small red LIVE capsule with white label, scaled for avatar size.
struct BroadcastLiveBadgeView: View {
    var scale: CGFloat = 1

    var body: some View {
        Text("LIVE")
            .font(.system(size: 9 * scale, weight: .bold))
            .foregroundStyle(.white)
            .padding(.horizontal, 5 * scale)
            .padding(.vertical, 2.5 * scale)
            .background(Capsule().fill(Color.red))
            .overlay(
                Capsule().stroke(Color.white.opacity(0.9), lineWidth: 0.5)
            )
            .accessibilityHidden(true)
    }
}

extension ExploreLiveTraderNow {
    func presentationProfile() -> Profile {
        let username = broadcasterUsername?.trimmingCharacters(in: .whitespacesAndNewlines).nonEmpty ?? "trader"
        let displayName = broadcasterDisplayName?.trimmingCharacters(in: .whitespacesAndNewlines).nonEmpty
            ?? username
        let avatar = broadcasterAvatarURL.flatMap { raw -> MediaReference? in
            let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty else { return nil }
            return MediaReference(id: trimmed, kind: .image, altText: nil)
        }
        return Profile(
            id: broadcasterProfileID,
            userID: UserID(broadcasterProfileID.rawValue),
            username: username,
            displayName: displayName,
            bio: nil,
            avatar: avatar,
            traderType: nil,
            tradingStyle: nil,
            primaryMarket: nil,
            startedTradingAt: nil,
            isPrivate: false,
            isCreator: false,
            createdAt: .now
        )
    }
}

private extension String {
    var nonEmpty: String? {
        isEmpty ? nil : self
    }
}