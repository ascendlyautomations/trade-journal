import SwiftUI

struct ProfileAchievementCard: View {
    let achievement: Achievement
    let imagePipeline: any ImagePipeline
    let engagementStore: EngagementStore
    let vaultStore: VaultStore
    let onOpen: () -> Void
    let onShare: () -> Void
    var isOwner: Bool = true
    var profilePin: ProfilePinCallbacks? = nil
    var isProfilePinned: Bool = false

    @Environment(\.themeColors) private var colors
    @Environment(\.experienceTheme) private var theme

    private var isPinnedToProfile: Bool {
        isProfilePinned || (profilePin?.isPinned(.achievement, achievement.id.rawValue) ?? false)
    }

    private var target: InteractionTarget { .achievement(achievement.id) }

    /// Attachment presence only, matches Achievement detail (not load/failure state).
    private var mediaReference: MediaReference? {
        guard let image = achievement.image else { return nil }
        let trimmed = image.id.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : image
    }

    var body: some View {
        ExperienceCard {
            VStack(alignment: .leading, spacing: ExperienceSpacing.sm) {
                Group {
                    if let mediaReference {
                        ProfileCompactCardMediaSection {
                            ProfileCompactMediaThumbnail(
                                reference: mediaReference,
                                purpose: .postImage,
                                imagePipeline: imagePipeline
                            )
                            .accessibilityHidden(true)
                        } metadata: {
                            achievementCardMetadata
                        }
                    } else {
                        achievementCardMetadata
                    }
                }
                .contentShape(Rectangle())
                .experienceDoubleTapLike(
                    target: target,
                    store: engagementStore,
                    onSingleTap: onOpen
                )

                EngagementBar(
                    target: target,
                    store: engagementStore,
                    vaultStore: vaultStore,
                    onCommentTap: onOpen,
                    onShareTap: onShare,
                    vaultRef: ProfileCardMediaPresence.engagementVaultRef(
                        for: target,
                        profileIsOwner: isOwner
                    )
                )
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("profile.achievements.card.\(achievement.id.rawValue)")
    }

    private var achievementCardMetadata: some View {
        VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
            PublicAchievementContentStack(
                achievement: achievement,
                showsFeaturedTag: achievement.isFeatured,
                showsPinnedIndicator: isPinnedToProfile
            )

            Text(TradeDisplay.dateText(achievement.achievedAt))
                .experienceStyle(.caption, color: colors.secondaryText)
        }
        .frame(maxWidth: .infinity, alignment: .topLeading)
    }
}
